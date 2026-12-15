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


def compute_prediction(rows: list[dict], timeframe: str) -> dict[str, Any]:
    if timeframe not in STEP:
        raise ValueError('週期只允許 4H / 1D / 1W')
    if not isinstance(rows, list) or len(rows) > 1600:
        raise ValueError('K 線資料筆數無效')
    m, h, n = PATTERN[timeframe], HORIZON, len(rows)
    if n < 2*m+h+1:
        raise ValueError(f'歷史資料不足：{timeframe} {n} 根，至少 {2*m+h+1} 根')
    cleaned = []
    for r in rows:
        try:
            item = {k: float(r[k]) for k in ('open','high','low','close')}
            t = int(r['time'])
        except (KeyError, ValueError, TypeError) as e:
            raise ValueError('OHLC 資料格式錯誤') from e
        if any(not math.isfinite(v) or v <= 0 for v in item.values()) or item['high'] < max(item['open'],item['close']) or item['low'] > min(item['open'],item['close']):
            raise ValueError('OHLC 欄位有無效價格')
        if cleaned and t <= cleaned[-1]['time']:
            raise ValueError('K 線時間未遞增')
        cleaned.append({'time': t, **item})
    logs = np.log(np.asarray([r['close'] for r in cleaned], dtype=np.float64))
    query_start = n-m
    query = logs[query_start:]
    if float(np.std(query)) < 1e-9:
        raise ValueError('目前 K 線過於平坦，無法比較類比型態')
    # `history` ends before the live query and leaves room for an observed 8-K continuation.
    history = logs[:query_start-h]
    if history.size < m:
        raise ValueError('歷史資料不足：找不到已完成的後續 K 線')
    # A REAL call into upstream STUMPY, not a JavaScript reimplementation.
    matches = stumpy.match(query, history, max_matches=None, max_distance=np.inf)
    scored = []
    for distance, index in matches:
        start = int(index)
        end = start + m - 1
        if start < 0 or end + h >= query_start:
            continue
        d = float(distance) / math.sqrt(m)
        if not math.isfinite(d):
            continue
        scored.append((d, start, end))
    scored.sort(key=lambda x: (x[0], x[1]))
    chosen = []
    for distance, start, end in scored:
        # Prevent counting near-duplicates from the same historical event as independent trials.
        if any(abs(start - other[1]) < m+h for other in chosen):
            continue
        chosen.append((distance, start, end))
        if len(chosen) >= 20:
            break
    if not chosen:
        raise ValueError('STUMPY 找不到有效的歷史相似型態')
    distance, start, end = chosen[0]
    ratio = cleaned[-1]['close'] / cleaned[end]['close']
    future = cleaned[end+1:end+1+h]
    scaled = [{"time": cleaned[-1]['time'] + STEP[timeframe]*(i+1),
               **{key: float(row[key]*ratio) for key in ('open','high','low','close')}}
              for i,row in enumerate(future)]
    up_count = sum(cleaned[end_i+h]['close'] > cleaned[end_i]['close'] for _,_,end_i in chosen)
    return {'engine': 'official-stumpy-'+str(stumpy.__version__), 'timeframe': timeframe,
            'pattern':m, 'horizon':h, 'queryStartIndex':query_start,
            'matchStartIndex':start, 'matchEndIndex':end,
            'matchFrom': cleaned[start]['time'], 'matchTo': cleaned[end]['time'],
            'distance':distance, 'samples':len(chosen), 'riseCount':int(up_count),
            'historicalRatePct':round(100*up_count/len(chosen),1),
            'metric':'8-bar-close-above-match-close', 'bars':scaled,
            'sourceCount':n, 'candidates':len(scored),
            'matches':[{'startIndex':s,'endIndex':e,'distance':d} for d,s,e in chosen]}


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
