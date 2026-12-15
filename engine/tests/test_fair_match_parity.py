import json
import math
import subprocess
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from stumpy_predict import compute_prediction
ROOT=Path(__file__).resolve().parents[2]

def bars(n=220, step=86400):
    start=1672617600
    result=[]
    for i in range(n):
        p=40000*math.exp(.0007*i+.048*math.sin(.25*i)+.03*math.cos(.71*i))
        result.append(dict(time=start+i*step,open=p*.997,high=p*1.007,low=p*.991,close=p))
    return result

class FairEngineTests(unittest.TestCase):
    def test_official_stumpy_and_js_share_exact_candidates_and_walkforward_cutoffs(self):
        for tf,step in [('4H',14400),('1D',86400),('1W',604800)]:
            data=bars(220,step)
            py=compute_prediction(data,tf)
            node="const A=require('./stumpy-analog.js');let str='';process.stdin.on('data',x=>str+=x).on('end',()=>{let q=JSON.parse(str);let r=A.findAnalog(q.rows,q.timeframe);console.log(JSON.stringify(r));});"
            raw=subprocess.run(['node','-e',node],input=json.dumps({'rows':data,'timeframe':tf}),text=True,capture_output=True,cwd=ROOT,check=True)
            js=json.loads(raw.stdout)
            self.assertEqual([r['startIndex'] for r in js['matches']],[r['startIndex'] for r in py['matches']],tf)
            self.assertEqual((js['samples'],js['riseCount']),(py['samples'],py['riseCount']),tf)
            self.assertEqual(js['historicalRatePct'],py['historicalRatePct'],tf)
            self.assertEqual(len(js['bars']),len(py['bars']))
            for jbar,pbar in zip(js['bars'],py['bars']):
                self.assertEqual(jbar['time'],pbar['time'])
                for field in ['open','high','low','close']:
                    self.assertAlmostEqual(jbar[field],pbar[field],places=7)
            self.assertEqual(js['experiment']['currentMA3']['samples'],py['experiment']['currentMA3']['samples'])
            self.assertEqual([r['startIndex'] for r in js['experiment']['currentMA3']['matches']],[r['startIndex'] for r in py['experiment']['currentMA3']['matches']],tf)
            for mode in ['base','ma3','pairedBase']:
                a=js['experiment']['walkForward'][mode]; b=py['experiment']['walkForward'][mode]
                self.assertEqual((a['count'],a['hits'],a['cutoffs']),(b['count'],b['hits'],b['cutoffs']),tf+' '+mode)
                self.assertAlmostEqual(a['mapePct'] or 0,b['mapePct'] or 0,places=2)
    def test_no_lookahead_and_consistent_ma3_filter(self):
        x=compute_prediction(bars(220),'1D')
        self.assertTrue(all(m['endIndex']+8<x['queryStartIndex'] for m in x['matches']))
        self.assertEqual(x['experiment']['ma3Rule'],'same-timeframe-ma3-slope-and-close-position')
        for k in ['base','ma3']:
            v=x['experiment']['walkForward'][k]
            self.assertTrue(all(c+8<220 for c in v['cutoffs']))

if __name__=='__main__':unittest.main()
