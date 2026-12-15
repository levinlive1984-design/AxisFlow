"""Official STUMPY historical analog for BTC. NOT a probabilistic forecast model.

`stumpy.match` finds z-normalized log-close motifs; continuations are real historical
OHLC rescaled at the present close. Reported rate is an observed historical fraction.
"""
from __future__ import annotations
import json
import math
import os
import sys
import urllib.request
import urllib.error
from typing import Any
import numpy as np
import stumpy

STEP = {"4H": 14400, "1D": 86400, "1W": 604800}
PATTERN = {"4H": 24, "1D": 24, "1W": 12}
HORIZON = 8


# Matching policies must remain identical to stumpy-analog.js. Python retains
# the upstream STUMPY library via stumpy.mass() (full distance profile);
# unlike stumpy.match(), mass does NOT discard overlapping candidates early.
MAX_MATCHES = 20
REPLAY_POINTS = 18
MA3_FLAT = .0005


def ma3_state(closes: list[float], end: int) -> dict:
    value = (closes[end]+closes[end-1]+closes[end-2])/3
    previous = (closes[end-1]+closes[end-2]+closes[end-3])/3
    slope = (value-previous)/previous
    return {'slope':'up' if slope>MA3_FLAT else 'down' if slope < -MA3_FLAT else 'flat',
            'position':'above' if closes[end]>=value else 'below'}


def choose_matches(scored: list[dict], gap: int) -> list[dict]:
    chosen=[]
    for item in scored:
        if any(abs(item['startIndex']-other['startIndex'])<gap for other in chosen):
            continue
        chosen.append({k:item[k] for k in ('startIndex','endIndex','distance')})
        if len(chosen)==MAX_MATCHES:
            break
    return chosen


def rate(matches: list[dict], cleaned: list[dict], horizon: int) -> dict:
    up=sum(cleaned[m['endIndex']+horizon]['close']>cleaned[m['endIndex']]['close'] for m in matches)
    n=len(matches)
    return {'samples':n,'riseCount':int(up),'historicalRatePct':round(100*up/n,1) if n else None,
            'matches':matches}


def find_matches(rows: list[dict], m: int, h: int) -> dict:
    n=len(rows)
    q=n-m
    if n<2*m+h+1:
        raise ValueError(f'歷史資料不足：目前 {n} 根，至少 {2*m+h+1} 根')
    closes=[r['close'] for r in rows]
    logs=np.log(np.asarray(closes,dtype=np.float64))
    query=logs[q:]
    if float(np.std(query))<1e-9:
        raise ValueError('目前 K 線過於平坦，無法比較類比型態')
    # Keep every eligible candidate whose future 8K completed before query.
    # This is the REAL official Python STUMPY MASS implementation.
    history=logs[:q-h]
    distances=stumpy.mass(query,history)
    query_ma3=ma3_state(closes,n-1)
    scored=[]
    for start,dist in enumerate(distances):
        if np.std(history[start:start+m])<1e-9:
            continue
        distance=float(dist)/math.sqrt(m)
        if not math.isfinite(distance):
            continue
        end=start+m-1
        scored.append({'startIndex':start,'endIndex':end,'distance':distance,
                       'ma3State':ma3_state(closes,end)})
    scored.sort(key=lambda x:(x['distance'],x['startIndex']))
    matches=choose_matches(scored,m+h)
    if not matches:
        raise ValueError('STUMPY 找不到有效的歷史相似型態')
    ma3_matches=choose_matches([x for x in scored if x['ma3State']==query_ma3],m+h)
    return {'matches':matches,'ma3Matches':ma3_matches,'queryMA':query_ma3,'queryStartIndex':q,'candidates':len(scored)}


def walk_forward(rows: list[dict], m: int, h: int) -> dict:
    n=len(rows)
    last=n-h-1
    first=max(2*m+h,last-(REPLAY_POINTS-1)*h)
    observations={'base':[],'ma3':[]}
    for cutoff in range(first,last+1,h):
        past=rows[:cutoff+1]
        found=find_matches(past,m,h)
        for name,choices in [('base',found['matches']),('ma3',found['ma3Matches'])]:
            if not choices:
                continue
            match=choices[0]
            predicted=past[-1]['close']*past[match['endIndex']+h]['close']/past[match['endIndex']]['close']
            actual=rows[cutoff+h]['close']
            hit=(predicted>past[-1]['close'])==(actual>past[-1]['close'])
            observations[name].append({'cutoff':cutoff,'hit':hit,'ape':abs(predicted-actual)/actual*100})
    ma3_cutoffs={x['cutoff'] for x in observations['ma3']}
    observations['pairedBase']=[x for x in observations['base'] if x['cutoff'] in ma3_cutoffs]
    stats={}
    for name,items in observations.items():
        count=len(items)
        hits=sum(x['hit'] for x in items)
        stats[name]={'count':count,'hits':int(hits),
                     'hitRatePct':round(100*hits/count,1) if count else None,
                     'mapePct':round(sum(x['ape'] for x in items)/count,2) if count else None,
                     'cutoffs':[x['cutoff'] for x in items]}
    return stats


def compute_prediction(rows: list[dict], timeframe: str) -> dict[str, Any]:
    if timeframe not in STEP:
        raise ValueError('週期只允許 4H / 1D / 1W')
    if not isinstance(rows,list) or len(rows)>1600:
        raise ValueError('K 線資料筆數無效')
    cleaned=[]
    for r in rows:
        try:
            item={k:float(r[k]) for k in ('open','high','low','close')}
            t=int(r['time'])
        except (KeyError,ValueError,TypeError) as e:
            raise ValueError('OHLC 資料格式錯誤') from e
        if any(not math.isfinite(v) or v<=0 for v in item.values()) or item['high']<max(item['open'],item['close']) or item['low']>min(item['open'],item['close']):
            raise ValueError('OHLC 欄位有無效價格')
        if cleaned and t<=cleaned[-1]['time']:
            raise ValueError('K 線時間未遞增')
        cleaned.append({'time':t,**item})
    m,h=PATTERN[timeframe],HORIZON
    found=find_matches(cleaned,m,h)
    matches=found['matches']
    base=rate(matches,cleaned,h)
    ma3=rate(found['ma3Matches'],cleaned,h)
    best=matches[0]
    start,end=best['startIndex'],best['endIndex']
    ratio=cleaned[-1]['close']/cleaned[end]['close']
    future=cleaned[end+1:end+h+1]
    scaled=[{'time':cleaned[-1]['time']+STEP[timeframe]*(i+1),
             **{key:float(row[key]*ratio) for key in ('open','high','low','close')}}
            for i,row in enumerate(future)]
    return {'engine':'official-stumpy-'+str(stumpy.__version__),'timeframe':timeframe,
            'pattern':m,'horizon':h,'queryStartIndex':found['queryStartIndex'],
            'matchStartIndex':start,'matchEndIndex':end,
            'matchFrom':cleaned[start]['time'],'matchTo':cleaned[end]['time'],
            'distance':best['distance'],**base,'metric':'8-bar-close-above-match-close',
            'bars':scaled,'sourceCount':len(cleaned),'candidates':found['candidates'],
            'experiment':{'policy':'full-distance-ranking-independent-pattern-plus-horizon',
                          'ma3Rule':'same-timeframe-ma3-slope-and-close-position',
                          'ma3State':found['queryMA'],'currentMA3':ma3,
                          'walkForward':walk_forward(cleaned,m,h)}}


def http_json(url:str,*,payload:dict|None=None,token:str='') -> dict:
    data=None if payload is None else json.dumps(payload,ensure_ascii=False).encode()
    # Cloudflare's workers.dev Browser Integrity Check blocks Python-urllib's default UA.
    # Use a descriptive application UA for BOTH job input GET and result callback POST.
    headers={'Accept':'application/json','User-Agent':'AxisFlow-STUMPY-Runner/1.0 (+https://github.com/levinlive1984-design/AxisFlow)'}
    if data is not None:headers['Content-Type']='application/json'
    if token:headers['Authorization']='Bearer '+token
    method='POST' if data is not None else 'GET'
    req=urllib.request.Request(url,data=data,headers=headers,method=method)
    try:
        with urllib.request.urlopen(req,timeout=45) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as error:
        # Don't echo credentials or user-supplied OHLC into public Actions logs.
        content_type=error.headers.get('Content-Type','') if error.headers else ''
        body=error.read(2048).decode('utf-8','replace')
        reason='request denied'
        if 'application/json' in content_type:
            try:
                reason=str(json.loads(body).get('error','request denied'))[:140]
            except (ValueError,AttributeError):
                pass
        elif error.code==403 and '1010' in body:
            reason='Cloudflare workers.dev Browser Integrity Check (1010)'
        raise RuntimeError(f'{method} Worker HTTP {error.code}: {reason}') from error


def run_job() -> None:
    url=os.environ['WORKER_BASE_URL'].rstrip('/')
    token=os.environ['WORKER_CALLBACK_TOKEN']
    job_id=os.environ['STUMPY_JOB_ID']
    base=f'{url}/api/internal/stumpy/jobs/{job_id}'
    try:
        payload=http_json(base+'/input',token=token)
        result=compute_prediction(payload['rows'],payload['timeframe'])
        response={'status':'ready','result':result}
    except Exception as e:
        response={'status':'error','error':str(e)[:300]}
    try:
        final=http_json(base,payload=response,token=token)
    except Exception as callback_error:
        if response['status']=='error':
            raise RuntimeError('STUMPY input/analysis failed: '+response['error']+'; callback failed: '+str(callback_error)) from callback_error
        raise RuntimeError('STUMPY callback failed: '+str(callback_error)) from callback_error
    if not final.get('ok') or response['status']=='error':
        raise RuntimeError('STUMPY job failure: '+str(response.get('error','callback rejected')))


if __name__=='__main__':
    if '--stdin' in sys.argv:
        incoming=json.load(sys.stdin)
        print(json.dumps(compute_prediction(incoming['rows'],incoming['timeframe']),ensure_ascii=False))
    else:
        run_job()
