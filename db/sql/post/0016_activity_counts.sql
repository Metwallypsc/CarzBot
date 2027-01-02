-- No visitor, session, account, timestamp of an individual action, free text or query.
CREATE TABLE IF NOT EXISTS public.activity_counts (
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'UTC')::date),
  kind varchar(16) NOT NULL CHECK (kind IN ('view','click','feature','brand','model','search','registration','login','failure')),
  page varchar(30) NOT NULL,
  label varchar(24) NOT NULL DEFAULT '',
  brand varchar(64) NOT NULL DEFAULT '',
  model varchar(100) NOT NULL DEFAULT '',
  source varchar(24) NOT NULL,
  country varchar(2) NOT NULL DEFAULT '',
  region varchar(4) NOT NULL DEFAULT '',
  device varchar(10) NOT NULL,
  browser varchar(12) NOT NULL,
  total bigint NOT NULL DEFAULT 1 CHECK(total>0),
  PRIMARY KEY(day,kind,page,label,brand,model,source,country,region,device,browser)
);
CREATE OR REPLACE FUNCTION public.expire_activity_counts() RETURNS void LANGUAGE sql AS $$
  DELETE FROM public.activity_counts WHERE ctid IN (
    SELECT ctid FROM public.activity_counts WHERE day < (now() AT TIME ZONE 'UTC')::date - 179 LIMIT 1000
  )
$$;
