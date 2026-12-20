"""Cross-reference the local PDF text and the human-readable observation log.

This check is intentionally separate from the publishable assets.
"""
from pathlib import Path
import re
import json
from collections import Counter
from difflib import SequenceMatcher

root = Path(__file__).resolve().parent.parent
private = root / 'private'
get = lambda p: json.loads(p.read_text(encoding='utf8'))
pages = [''] + [re.sub(r'\s+', '', text) for text in get(private / 'pages.json')[1:]]
book = get(root / 'src/data/book.json')
scenes = book['scenes']
events = [e for s in scenes for e in s['events']]
names = dict(zip('蓝妈妈 韩教育 曹人类 高热忱 权灵感 董英才 许不知 张孤单 带领者'.split(), 'LHCGQDXZT'))
marker = re.compile('(' + '|'.join(names) + '|[LHCGQDXZ])：(?![“])')
issues = {140:'追问对象是许不知，实际说话人是权灵感', 150:'蓝妈妈看着许不知说话，标记落在对象名后', 268:'权灵感向曹人类接话，两个发言标记之间另有叙述式提问'}
rows = ['PDF页\t说话人标记\t概述中的发言者\t程序提示与核对说明']
for i in range(11,274):
    a = ''.join(names.get(k,k) for k in marker.findall(pages[i]))
    b = ''.join(e['who'] for e in events if e['page'] == i and e['kind'] == '>')
    op = SequenceMatcher(None,a,b,autojunk=False).get_opcodes()
    gap = any(t in ('delete','replace') for t,*_ in op)
    note = issues.get(i,'需看原页') if gap else '标记检查未发现跳项' if a else '无独立的冒号式标记'
    rows.append(f'{i}\t{a}\t{b}\t{note}')
(private / 'speakers.tsv').write_text('\n'.join(rows),encoding='utf-8-sig')
assert not any('需看原页' in line for line in rows)
# A run of 26 verbatim characters warrants review even if it came from a title.
text = ''.join(pages)
grams = set(text[i:i+26] for i in range(len(text)-25))
for s in scenes:
    for content in [s['summary'],s['insight'],*(x['text'] for x in [*s['events'],*s['reviews']])]:
        content = re.sub(r'\s+','',content)
        assert not any(content[i:i+26] in grams for i in range(len(content)-25)), s['title']
print('Marker check complete. All', len(pages)-1, 'PDF pages registered.')
print('Event kinds',dict(Counter(e['kind'] for e in events)))
print('Scene group counts:')
for n in range(13):
    segments = [s for s in scenes if s['night']==n]
    acts = [e for s in segments for e in s['events']]
    print(n, len(segments), len(acts), ''.join(book['seats'][n]), dict(Counter(e['kind'] for e in acts)))

