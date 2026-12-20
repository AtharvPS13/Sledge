"""Summarise the five raw observations saved alongside this script."""
from pathlib import Path
from statistics import mean,median
import json
here=Path(__file__).parent
for tag in ('main-390','rc-390','main-1440','rc-1440','hd-1440'):
    result=json.loads((here/(tag+'.json')).read_text())
    assert result['extra']==[]
    assert {r[0] for r in result['resources']}=={'/cold','/lost.css','/lost.js'}
    print(tag, 'transferred', sum(r[1] for r in result['resources']), 'encoded', sum(r[2] for r in result['resources']))
    for a,b in [(0,404),(0,100),(100,155),(155,266),(266,336),(336,404)]:
        t=sorted(dt for z,dt in result['times'] if a<=z<b)
        print(f'{a:3}–{b} m  {len(t):4} frames  {1000/mean(t):5.2f} fps  median {median(t):4.1f} ms  p95 {t[int(len(t)*.95)]:4.1f} ms')
