"""Searches the read-only corpus and prints short passages with their source.

  python3 -I scripts/corpus.py 'metabolic|rift' --who 'marx|foster' --max 8
  python3 -I scripts/corpus.py --list            the files and their size

It reads line by line, so it stays small in memory. One search at a time.
"""
import argparse, glob, json, os, re

ROOT = os.path.expanduser('~/Desktop/projects/radicalize-me-v2/data/corpus')
p = argparse.ArgumentParser()
p.add_argument('pattern', nargs='?')
p.add_argument('--who', default='', help='pattern for author, title or address')
p.add_argument('--file', default='*', help='which files, for example lenin')
p.add_argument('--max', type=int, default=8)
p.add_argument('--around', type=int, default=300)
p.add_argument('--list', action='store_true')
a = p.parse_args()
files = sorted(glob.glob(f'{ROOT}/{a.file}.jsonl'), key=os.path.getsize)
if a.list or not a.pattern:
    for f in files:
        print(f'{os.path.getsize(f) // 2**20:6} MB  {os.path.basename(f)[:-6]}')
    raise SystemExit
want, who, shown = re.compile(a.pattern, re.I), re.compile(a.who, re.I), 0
for f in files:
    with open(f, encoding='utf-8', errors='ignore') as lines:
        for line in lines:
            if not want.search(line):
                continue
            try:
                d = json.loads(line)
            except ValueError:
                continue
            text = next((d[k] for k in ('text', 'content', 'body') if isinstance(d.get(k), str)), '')
            source = ' | '.join(str(d[k])[:140] for k in ('author', 'title', 'chapter', 'url', 'source') if d.get(k))
            m = want.search(text)
            if not m or not who.search(source):
                continue
            print(f'[{os.path.basename(f)[:-6]}] {source}\n  ' + re.sub(r'\s+', ' ', text[max(0, m.start() - a.around):m.end() + a.around]) + '\n')
            shown += 1
            if shown >= a.max:
                raise SystemExit
