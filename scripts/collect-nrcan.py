"""Cache public NRCan ratings. Feed only exact registered identities to sync-models."""
from collections import defaultdict
import csv
import io
import json
from pathlib import Path
import re
import sys
import time
from urllib.request import Request, urlopen

catalog = 'https://open.canada.ca/data/api/action/package_show?id=98f1a129-f628-4ce4-b24d-6f16bf24dd64'
folder = Path('data_engine/raw/nrcan')
folder.mkdir(parents=True, exist_ok=True)

def fetch(url):
    if not url.startswith('https://open.canada.ca/data/'):
        raise ValueError('Unexpected source')
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={'User-Agent':'CarzBotResearch/1.1 (https://github.com/Metwallypsc/CarzBot)'}), timeout=25) as response:
                data = response.read(5000001)
                if len(data)>5000000 or not response.url.startswith('https://open.canada.ca/data/'):
                    raise ValueError('Unexpected response')
                return data
        except OSError as error:
            if getattr(error,'code',0)==429 or attempt==2:
                raise
            time.sleep(2**attempt)

def read(path,url):
    if path.is_file() and '--refresh' not in sys.argv:
        return path.read_bytes()
    try:
        data=fetch(url)
    except OSError:
        if not path.exists(): raise
        print('Using previous cache',path.name)
        return path.read_bytes()
    if path.suffix=='.json':
        if not json.loads(data)['result']['resources']:raise ValueError('Empty directory')
    elif not data.startswith(b'Model year,Make,Model,'):
        raise ValueError('Unexpected CSV format')
    temp=path.with_suffix('.tmp')
    temp.write_bytes(data)
    temp.replace(path)
    return data

def collect():
    source=json.loads(read(folder/'resources.json',catalog))['result']
    data=defaultdict(set)
    files=0
    for item in source['resources']:
        url=item['url']
        if item['format']!='CSV' or 'en' not in item.get('language',[]) or '2-cycle' in url:
            continue
        name=url.rsplit('/',1)[-1]
        if not re.fullmatch(r'my[0-9a-z-]+\.csv',name):raise ValueError(name)
        raw=read(folder/name,url)
        files+=1
        for row in csv.DictReader(io.StringIO(raw.decode('cp1252'))):
            year=int(row['Model year'])
            engine=row.get('Engine size (L)')
            motor=row.get('Motor (kW)')
            if not 1995<=year<=2100:raise ValueError('Year')
            spec=[]
            if engine:
                if not 0<float(engine)<15:raise ValueError('Engine')
                spec.append(f'{float(engine):g} L')
            if motor and re.fullmatch(r'\d{1,4}',motor):
                spec.append(motor+' kW')
            if not spec:continue
            data[row['Make'].strip(),row['Model'].strip(),year,url].add(' + '.join(spec))
    if files<6 or len(data)<10000:raise ValueError('Review incomplete source list')
    out=folder/'observations.json'
    tmp=out.with_suffix('.tmp')
    tmp.write_text(json.dumps([[*key,sorted(spec)] for key,spec in sorted(data.items())]),encoding='utf8')
    tmp.replace(out)
    print(files,'files,',len(data),'Canadian model-year observations before matching')

if __name__=='__main__':collect()
