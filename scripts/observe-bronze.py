"""Read S3 metadata only. Optionally append aggregate counts to the pinned staging branch."""
import argparse
import ast
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
import re
from urllib.parse import urlsplit

import boto3
import psycopg
from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parents[1]


def inputs():
    # Derive the manifest without importing the worker (which can start network clients).
    code = (ROOT / 'infra/oracle-vps/worker/ingest_carzbot_v2.py').read_text(encoding='utf8')
    families = ast.literal_eval(re.search(r'FAMILY_SLUGS = (\[[^\]]+\])', code)[1])
    required = {f'raw/master_families/{name}.json' for name in families}
    required.update(re.findall(r'"(raw/[^"{}]+)"', code.split('keys = [f"raw/master_families/', 1)[1].split(']', 2)[1]))
    if len(required) != len(families)+6:
        raise ValueError('Worker manifest changed, review input mapping.')
    return required


def main(write):
    settings = dotenv_values(ROOT/'.env.aws.carzbot.local')
    client = boto3.client('s3', region_name=settings['AWS_REGION'],
                          aws_access_key_id=settings['AWS_ACCESS_KEY_ID'],
                          aws_secret_access_key=settings['AWS_SECRET_ACCESS_KEY'])
    required = inputs()
    objects = defaultdict(list)
    seen = set()
    for page in client.get_paginator('list_objects_v2').paginate(Bucket=settings['CARZBOT_BRONZE_BUCKET'],Prefix='raw/'):
        for item in page.get('Contents',[]):
            key = item['Key']
            if key.endswith('/'):
                continue
            seen.add(key)
            group = key.split('/')[1]
            objects[group if group in {'master_families','registries','sqlite','external','pdf','pdfs'} else 'other'].append(item)
    stamp = datetime.now(timezone.utc)
    rows = [(stamp,group,max(i['LastModified'] for i in items),len(items),
             sum(i['Key'] in required for i in items)) for group,items in sorted(objects.items())]
    for _,group,latest,n,used in rows:
        print(group,n,'requested by loader',used,'latest UTC',latest.isoformat())
    print('Missing inputs',len(required-seen),'outside manifest',len(seen-required))
    if write:
        env = dotenv_values(ROOT/'.env.local')
        url = env['DATABASE_URL']
        if env['NEON_BRANCH'] != 'carzbot-staging' or not re.fullmatch(
                r'ep-lingering-shadow-avl4gdw7(-pooler)?\.[\w.-]+\.neon\.tech',urlsplit(url).hostname or ''):
            raise ValueError('Staging only')
        with psycopg.connect(url,sslmode='require',connect_timeout=10) as db:
            with db.cursor() as cur:
                cur.executemany('INSERT INTO carzbot_v2.source_observations(observed_at,prefix,latest,objects,consumed) VALUES (%s,%s,%s,%s,%s)', rows)
    return int(bool(required-seen))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--record-staging',action='store_true')
    try:
        raise SystemExit(main(parser.parse_args().record_staging))
    except Exception as exc:
        raise SystemExit('Inventory unavailable: '+type(exc).__name__) from None
