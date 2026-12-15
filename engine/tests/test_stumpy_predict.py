import unittest
import sys
from pathlib import Path
import math
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from stumpy_predict import compute_prediction


def bars(n=180, step=86400):
    start=1672617600
    out=[]
    for i in range(n):
        p=42000 * math.exp(i*.001 + .045*math.sin(i*.17) + .027*math.sin(i*.53))
        o=p*(1+.002*math.cos(i*.37)); c=p
        out.append(dict(time=start+i*step,open=o,high=max(o,c)*1.003,low=min(o,c)*.997,close=c))
    return out

class OfficialSTUMPYTest(unittest.TestCase):
    def test_uses_official_module_and_has_valid_future_bars(self):
        r=compute_prediction(bars(),'1D')
        self.assertEqual(r['engine'],'official-stumpy-1.14.1')
        self.assertEqual(len(r['bars']),8)
        self.assertGreater(r['samples'],0)
        self.assertLessEqual(r['riseCount'],r['samples'])
        self.assertEqual(r['bars'][0]['time'],bars()[-1]['time']+86400)
    def test_each_match_has_finished_before_query(self):
        r=compute_prediction(bars(),'1D')
        self.assertLessEqual(r['matchEndIndex']+r['horizon'],r['queryStartIndex']-1)
    def test_requires_enough_data(self):
        with self.assertRaisesRegex(ValueError,'歷史資料不足'):
            compute_prediction(bars(21),'1W')
    def test_distinct_timeframes(self):
        for name,step in [('4H',14400),('1D',86400),('1W',604800)]:
            r=compute_prediction(bars(180,step),name)
            self.assertEqual(r['bars'][7]['time'],bars(180,step)[-1]['time']+step*8)
    def test_flat_prices_are_rejected(self):
        a=bars()
        for x in a:x.update(open=100,high=100,low=100,close=100)
        with self.assertRaisesRegex(ValueError,'平坦|類比'):
            compute_prediction(a,'1D')

if __name__=='__main__':unittest.main()
