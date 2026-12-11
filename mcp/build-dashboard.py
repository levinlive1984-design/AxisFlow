import re
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out='// AxisFlow MCP v1.0.0-rc.10 single-file dashboard deployment.\n'+(root/'monitor-engine.js').read_text()+'\n;\n'+(root/'daily-sync.js').read_text()+'\n;\n'+(root/'ma3-matrix.js').read_text()+'\n;\n'
files=['pionex-live','pionex-contracts','coinglass-reader','radar-data','worker']
for n in files:
 s=(root/'mcp'/f'{n}.mjs').read_text(); names=[]
 s=re.sub(r"^import ['\"]\.\./(?:monitor-engine|daily-sync|ma3-matrix)\.js['\"];\s*$",'',s,flags=re.M)
 s=re.sub(r"^import (\{[^}]+\}) from ['\"]\./([^'\"]+)\.mjs['\"];\s*$",lambda m:'const '+m[1]+'=__'+m[2].replace('-','_')+';\n',s,flags=re.M)
 def exp(m): names.append(m[2]); return m[1]+' '+m[2]
 s=re.sub(r'\bexport ((?:async )?function|const) (\w+)',exp,s)
 if n=='worker':s=s.replace('export default {','const worker={');names.append('worker')
 assert not re.search(r'^\s*(import|export)\s',s,re.M),n
 out+='\nconst __'+n.replace('-','_')+'=(()=>{\n'+s+'\nreturn {'+','.join(names)+'};\n})();\n'
out+='export default __worker.worker;\n'
(root/'mcp'/'worker-dashboard.mjs').write_text(out)
