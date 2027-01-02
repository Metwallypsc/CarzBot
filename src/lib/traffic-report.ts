import 'server-only';
import { sqlClient } from '@/db';
import type { Ranking, Totals } from './reports';
import type { reportRange } from './report-range';

export async function trafficReport(range: ReturnType<typeof reportRange>) {
  // The source dimension exists only on browser counters. Server actions have no attribution cookie.
  const [row] = await sqlClient.query(
    `
    WITH events AS (
      SELECT *, day >= $2::date AS recent FROM activity_counts
      WHERE day >= $1::date AND day < $3::date
        AND ($4::text='' OR device=$4) AND ($5::text='' OR country=$5) AND ($6::text='' OR source=$6)
    ), periods AS (
      SELECT flag, coalesce(sum(total) FILTER(WHERE kind='view'),0) AS views,
        coalesce(sum(total) FILTER(WHERE kind='click'),0) AS clicks,
        coalesce(sum(total) FILTER(WHERE kind='feature'),0) AS features,
        coalesce(sum(total) FILTER(WHERE kind='failure'),0) AS failures,
        coalesce(sum(total) FILTER(WHERE kind='login'),0) AS logins
      FROM (VALUES(true),(false)) p(flag) LEFT JOIN events ON recent=flag GROUP BY flag
    ), daily AS (
      SELECT day::text AS day,sum(total) AS views FROM events WHERE kind='view' GROUP BY 1
    ), ranked AS (
      SELECT section, dimension AS label, sum(total) AS total FROM events
      CROSS JOIN LATERAL (VALUES
        ('page',CASE WHEN kind='view' THEN page END),
        ('source',CASE WHEN kind='view' THEN source END),
        ('country',CASE WHEN kind='view' THEN coalesce(nullif(country,''),'غير محدد') END),
        ('market',CASE WHEN kind='view' THEN CASE country WHEN 'EG' THEN 'مصر' WHEN '' THEN 'غير محدد' ELSE 'خارج مصر' END END),
        ('region',CASE WHEN kind='view' AND region<>'' THEN region END),
        ('device',CASE WHEN kind='view' THEN device END),
        ('browser',CASE WHEN kind='view' THEN browser END),
        ('brand',CASE WHEN kind='search' THEN nullif(brand,'') END),
        ('model',CASE WHEN kind='search' AND model<>'' THEN brand||' '||model END),
        ('choices',CASE WHEN kind IN ('brand','model') THEN trim(brand||' '||model) END),
        ('feature',CASE WHEN kind IN ('click','feature','failure') THEN page||' · '||kind||' · '||label END)
      ) t(section,dimension) WHERE recent AND dimension IS NOT NULL AND dimension<>'' GROUP BY 1,2
    )
    SELECT (SELECT min(day)::text FROM activity_counts WHERE kind='view') AS first_view,
      (SELECT jsonb_object_agg(flag,to_jsonb(p)-'flag') FROM periods p) AS totals,
      (SELECT jsonb_agg(d ORDER BY day) FROM daily d) AS daily,
      (SELECT jsonb_agg(r ORDER BY total DESC,label) FROM ranked r) AS ranking
    `,
    [range.previous, range.start, range.until, range.device, range.country, range.source],
  );
  return {
    firstView: row.first_view as string | null,
    current: row.totals.true as Totals,
    previous: row.totals.false as Totals,
    daily: (row.daily ?? []) as { day: string; views: number; visitors?: number }[],
    ranking: (row.ranking ?? []) as Ranking[],
    retention: null,
  };
}

export type RecentSearches = { minute: string; total: number; missing: number }[];
export async function recentSearches(): Promise<RecentSearches> {
  const rows = await sqlClient`
    WITH times AS (SELECT date_trunc('minute',now()) AS current_minute),
    sums AS (
      SELECT date_trunc('minute',created_at) AS minute, count(*)::int AS total,
        count(*) FILTER(WHERE status='no_results')::int AS missing
      FROM search_events,times WHERE created_at>=current_minute-interval '29 minutes' AND created_at<=now()
      GROUP BY 1
    )
    SELECT to_char(t AT TIME ZONE 'UTC','HH24:MI') AS minute,
      coalesce(total,0) AS total,coalesce(missing,0) AS missing
    FROM times CROSS JOIN LATERAL generate_series(current_minute-interval '29 minutes',current_minute,interval '1 minute') t
    LEFT JOIN sums ON sums.minute=t ORDER BY t`;
  return rows as RecentSearches;
}
