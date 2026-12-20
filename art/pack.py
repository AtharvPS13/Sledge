"""In the directory with data, replace the seven rider parts in a Sledge module."""
from pathlib import Path
import json,re,sys
source=Path(sys.argv[1])
s=source.read_text()
a=s.index('const palette = ')
b=s.index('const stacks = ',a)
c=s.index('\n]',b)+2
old=re.findall("'([^']+)'",s[b:c])
assert len(old)==12
raw=Path('data').read_text()
p,r=raw.split('const stacks = ')
new=json.loads(r)
assert len(new)==7
assert all(len(v)%7==0 and "'" not in v and '\\' not in v for v in new)
source.write_text(s[:a]+p+'const stacks = [\n'+''.join("  '"+v+"',\n" for v in new+old[7:])+']'+s[c:])
