# Notes for the plans that are not written yet

The planner of 05-18 to 05-21 built a trial of 05-20 and 05-21 and stopped before it wrote them. Read these notes with the outline.

## 05-18 and 05-19 against the outline

- `judgeEngines` has a module of its own'
for l in open('/root/.claude/projects/-home-user-pi-claude-marketplace/91f897e9-b732-57d2-96cd-1198f27e875d.jsonl'):
  if 'judgeEngines` has a module of its own' not in l: continue
  o=json.loads(l)
  if o.get('type')=='assistant': continue
  def walk(x):
      if isinstance(x,str): yield x
      elif isinstance(x,dict):
          for v in x.values(): yield from walk(v)
      elif isinstance(x,list):
          for v in x: yield from walk(v)
  for s in walk(o):
      if K in s and 'No plan repairs that.
