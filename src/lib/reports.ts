import 'server-only';
import { sqlClient } from '@/db';
import type { reportRange } from './report-range';

type Range = ReturnType<typeof reportRange>;
export type Ranking = { section: string; label: string; total: number };
export type Point = {
  day: string;
  searches: number;
  joins: number;
  missing: number;
  views?: number;
  visitors?: number;
};
export type Totals = Record<string, number | null>;

export async function businessReport(range: Range) {
  const args = [range.previous, range.start, range.until].map((date) => date + 'T00:00:00Z');
  // Use the existing transaction records for complete totals, including pre-consent history.
  const [ops] = await sqlClient.query(
    `
    WITH searches AS (
      SELECT created_at >= $2::timestamptz AS current_period, created_at, status,
        lower(trim(query)) AS phrase,
        query ~* '([?؟]|^(how|why|what|when|where|which|can|does|is|هل|ايه|إيه|ازاي|ليه|فين|متى|كيف|ما هو) )' AS question
      FROM search_events WHERE created_at >= $1 AND created_at < $3
    ), periods AS (
      SELECT p AS current_period,
        (SELECT count(*) FROM users WHERE created_at < CASE WHEN p THEN $3::timestamptz ELSE $2 END) AS accounts,
        (SELECT count(*) FROM users WHERE created_at >= CASE WHEN p THEN $2::timestamptz ELSE $1 END
          AND created_at < CASE WHEN p THEN $3::timestamptz ELSE $2 END) AS registrations,
        count(s.status) AS searches, count(*) FILTER (WHERE s.question) AS questions,
        count(*) FILTER (WHERE s.status='no_results') AS missing
      FROM (VALUES(true),(false)) v(p) LEFT JOIN searches s ON current_period=p GROUP BY p
    ), ranked AS (
      SELECT section, phrase AS label, count(*) AS total FROM searches
      CROSS JOIN LATERAL (VALUES ('questions',question),('gaps',status='no_results')) t(section,include)
      WHERE current_period AND include AND length(phrase) BETWEEN 2 AND 80
        AND phrase !~ '(@|https?[:]|[0-9٠-٩۰-۹]{6}|[a-z0-9]{15}|[*]|[+]|[.]com)'
        AND phrase !~ '([0-9٠-٩۰-۹][ .()-]*){7}'
        AND phrase !~ '(phone|email|address|اسمي|رقمي|عنواني|واتس|تليفون|اتصل|تواصل|password)'
      GROUP BY section, phrase HAVING count(*) >= 2
    ), daily AS (
      SELECT to_char(d AT TIME ZONE 'UTC','YYYY-MM-DD') AS day,
        (SELECT count(*) FROM search_events WHERE created_at>=d AND created_at<d+interval '24 hours') AS searches,
        (SELECT count(*) FROM users WHERE created_at>=d AND created_at<d+interval '24 hours') AS joins,
        (SELECT count(*) FROM search_events WHERE created_at>=d AND created_at<d+interval '24 hours' AND status='no_results') AS missing
      FROM generate_series($1::timestamptz,$3::timestamptz-interval '24 hours',interval '24 hours') d
    )
    SELECT (SELECT jsonb_object_agg(current_period,to_jsonb(p)-'current_period') FROM periods p) AS totals,
      (SELECT jsonb_agg(d ORDER BY day) FROM daily d) AS daily,
      (SELECT jsonb_agg(r) FROM (SELECT * FROM ranked ORDER BY total DESC, label LIMIT 500) r) AS ranking
  `,
    args,
  );
  return {
    current: ops.totals.true as Totals,
    previous: ops.totals.false as Totals,
    daily: (ops.daily as Point[]).slice(range.days),
    prior: (ops.daily as Point[]).slice(0, range.days),
    ranking: (ops.ranking ?? []) as Ranking[],
  };
}

export async function audienceReport(range: Range) {
  const [result] = await sqlClient.query(
    `
    WITH bounds AS (
      SELECT $1::timestamptz lo, $2::timestamptz mid, $3::timestamptz hi
    ), base AS (
      SELECT e.* FROM product_events e, bounds
      WHERE occurred_at >= least(lo,mid-interval '30 days') AND occurred_at < hi
        AND occurred_at >= now()-interval '180 days'
        AND ($4::text='' OR device=$4) AND ($5::text='' OR country=$5) AND ($6::text='' OR source=$6)
    ), periods AS (
      SELECT false AS current_period, lo AS a, mid AS b FROM bounds
      UNION ALL SELECT true,mid,hi FROM bounds
    ), events AS (
      SELECT e.*, p.current_period
      FROM base e JOIN periods p ON occurred_at>=a AND occurred_at<b
    ), sessions AS (
      SELECT current_period, visitor, visit, min(occurred_at) AS first_at,
        extract(epoch FROM max(occurred_at)-min(occurred_at)) AS seconds,
        bool_or(kind='registration') AS converted,
        (array_agg(page ORDER BY occurred_at DESC,id DESC) FILTER(WHERE kind='view'))[1] AS exit_page
      FROM events GROUP BY current_period,visitor,visit
    ), visitors AS (
      SELECT s.current_period, visitor, count(*) AS visits, sum(seconds) AS duration, bool_or(converted) AS converted,
        count(*) > 1 OR EXISTS (SELECT 1 FROM product_events e WHERE e.visitor=s.visitor
          AND e.occurred_at < p.a AND e.occurred_at>=now()-interval '180 days') AS repeat_visit
      FROM sessions s JOIN periods p USING(current_period) GROUP BY s.current_period,visitor,p.a
    ), summary AS (
      SELECT p.current_period, count(visitor) AS visitors, coalesce(sum(visits),0) AS sessions,
        count(*) FILTER (WHERE repeat_visit) AS returning,
        round(sum(duration)/nullif(sum(visits),0)) AS seconds,
        round(100.0 * count(*) FILTER(WHERE converted)/nullif(count(visitor),0),1) AS conversion,
        (SELECT count(*) FROM events e WHERE e.current_period=p.current_period AND kind='view') AS views,
        (SELECT count(*) FROM events e WHERE e.current_period=p.current_period AND kind='login') AS logins,
        (SELECT count(*) FROM events e WHERE e.current_period=p.current_period AND kind='failure') AS failures,
        (SELECT count(DISTINCT member) FROM base WHERE occurred_at>=b-interval '1 day' AND occurred_at<b) AS dau,
        (SELECT count(DISTINCT member) FROM base WHERE occurred_at>=b-interval '7 days' AND occurred_at<b) AS wau,
        (SELECT count(DISTINCT member) FROM base WHERE occurred_at>=b-interval '30 days' AND occurred_at<b) AS mau
      FROM periods p LEFT JOIN visitors USING(current_period) GROUP BY p.current_period,b
    ), daily AS (
      SELECT to_char(occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD') AS day, count(*) FILTER(WHERE kind='view') AS views,
        count(DISTINCT visitor) AS visitors FROM events GROUP BY 1
    ), views AS (
      SELECT page, lag(page) OVER(PARTITION BY visit ORDER BY occurred_at,id) AS origin FROM events WHERE current_period AND kind='view'
    ), counts AS (
      SELECT t.section,t.label,CASE WHEN section IN ('source','country','region','market','browser','device')
        THEN count(DISTINCT visitor) ELSE count(*) END AS total
      FROM events CROSS JOIN LATERAL (VALUES
        ('page',CASE WHEN kind='view' THEN page END),
        ('source',source),('country',coalesce(country,'—')),('region',region),
        ('market',CASE WHEN country='EG' THEN 'مصر' WHEN country IS NULL THEN 'غير محدد' ELSE 'خارج مصر' END),
        ('device',device),('browser',browser),
        ('brand',CASE WHEN kind='search' THEN brand END),
        ('model',CASE WHEN kind='search' AND model IS NOT NULL THEN concat_ws(' ',brand,model) END),
        ('choices',CASE WHEN kind IN ('brand','model') THEN concat_ws(' ',brand,model) END),
        ('feature',CASE WHEN kind IN ('feature','click','failure') THEN concat_ws(' · ',page,kind,label) END)
      ) AS t(section,label) WHERE current_period AND t.label IS NOT NULL GROUP BY t.section,t.label
      UNION ALL SELECT 'exit',exit_page,count(*) FROM sessions WHERE current_period AND exit_page IS NOT NULL GROUP BY 2
      UNION ALL SELECT 'path',origin||' → '||page,count(*) FROM views WHERE origin IS NOT NULL GROUP BY 2
    )
    SELECT (SELECT jsonb_object_agg(current_period,to_jsonb(s)-'current_period') FROM summary s) AS totals,
      (SELECT jsonb_agg(d) FROM daily d) AS daily,
      (SELECT jsonb_agg(c ORDER BY total DESC,label) FROM counts c) AS ranking,
      (SELECT round(100.0 * count(b.visitor)/nullif(count(*),0),1) FROM visitors a LEFT JOIN visitors b
        ON b.current_period AND a.visitor=b.visitor WHERE NOT a.current_period) AS retention
  `,
    [range.previous, range.start, range.until]
      .map((d) => d + 'T00:00:00Z')
      .concat(range.device, range.country, range.source),
  );
  return {
    current: result.totals.true as Totals,
    previous: result.totals.false as Totals,
    retention: result.retention === null ? null : Number(result.retention),
    ranking: (result.ranking ?? []) as Ranking[],
    daily: (result.daily ?? []) as Point[],
  };
}
