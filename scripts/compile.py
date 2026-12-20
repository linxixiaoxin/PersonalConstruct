"""Compile curated observations. Never publish extracted PDF text."""
from pathlib import Path
import re,json,hashlib,collections
root=Path(__file__).resolve().parent.parent
private=root/'private'
private.mkdir(exist_ok=True)
source=private/'pages.json'
if not source.exists():
    from pypdf import PdfReader
    pages=[None]+[p.extract_text() for p in PdfReader(next(root.glob('*.pdf'))).pages]
    source.write_text(json.dumps(pages,ensure_ascii=False),encoding='utf8')
raw=json.loads(source.read_text(encoding='utf8'))
assert len(raw)==274
pages=['']+[re.sub(r'\s','',v) for v in raw[1:]]
def dump(path,x):
    path.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':')),encoding='utf8')
ids=set()
anchors=json.loads((root/'scripts'/'anchors.json').read_text(encoding='utf8'))
def uid(prefix,key):
    ident=anchors.get(prefix+'/'+key, prefix+hashlib.sha256(key.encode()).hexdigest()[:11])
    assert re.fullmatch(prefix+'[a-f0-9]{11}',ident), key
    assert ident not in ids, key
    ids.add(ident)
    return ident
charts=[0,43,60,81,99,119,137,156,175,194,214,233,253]
seats=['','CDQZGT LXH','QDZ XCTHLG','DGCLXTQZH','ZGCHLTDXQ','LCGHXTQZD','X DGCZTLHQ','CZHXLTQGD','LQCHGTZDX','CHQZDTXLG','XDGZHTLQC','XZGHLTCDQ','CDQZGTLXH']
seats=[x.replace(' ','') for x in seats]
for r in seats[1:]:assert sorted(r)==sorted("LHQXCDZGT")
scenes=[]
ledger=collections.defaultdict(list)
catalog=collections.defaultdict(list)
n=-1
end=0
for path in sorted((root/'scripts').glob('[0-9]*.txt')):
    for line in path.read_text(encoding='utf8').splitlines():
        if not line:continue
        if line.isdigit():
            assert int(line)==n+1
            n=int(line);continue
        if line[0]=='@':
            title,tag,summary,insight=line[1:].split('|')
            s=dict(id=uid('s',str(n)+title),night=n,title=title,tag=tag,summary=summary,insight=insight,events=[],reviews=[])
            scenes.append(s)
            continue
        loc,info=line.split(' ',1)
        page,last=int(loc.split('-')[0]),int(loc.split('-')[-1])
        assert page>=end and last>=page,(loc,line)
        end=last
        if info.startswith('#'):
            s['reviews'].append(dict(page=page,end=last,text=info[1:]))
            for j in range(page,last+1): ledger[j].append(s['id']+' 复盘')
            continue
        for item in info.split(';'):
            match=re.fullmatch(r'([LHC GQDXZTAU]+)([>:!+-])([LHCGQDXZTAUO]*)(.+)',item)
            assert match,item
            who,kind,to,body=match.groups()
            assert len(body)>=2 and ' ' not in who
            key=f'{n}/{page}/{item}'
            eid=uid('e',key)
            s['events'].append(dict(id=eid,page=page,end=last,who=who,kind=kind,to=to,text=body))
            for j in range(page,last+1):ledger[j].append(eid)
            catalog[n].append(eid)
        s['page']=s['events'][0]['page']
        s['end']=last
names=dict(zip('LHCGQDXZT','蓝妈妈 韩教育 曹人类 高热忱 权灵感 董英才 许不知 张孤单 带领者'.split()))
overlaps={45:['眼神亮了一下','看向曹人类'],47:['另一半看向'],65:['三人举着手'],82:['不时互相凝视'],109:['两人露出','表现得无所谓'],110:['抹泪'],186:['低头致意'],226:['攥起拳头'],249:['逐一凝视']}
overlaps.update({50:['边听边点头'],76:['一起看向'],87:['全组看着'],109:['两人露出','表现得无所谓'],114:['哽咽'],123:['点头看着'],148:['其他人也看向'],168:['目光集中到'],170:['纷纷避开'],178:['直视权灵感'],189:['仍有人静静'],224:['大家看着'],239:['众人含泪'],249:['不断眨眼睛','逐一凝视'],264:['鼓励地看向']})
for s in scenes:
    previous=None
    for e in s['events']:
        body=e['text']
        e['mentions']=''.join(c for c,name in names.items() if name in body and c not in e['who']+e['to'])
        e['sim']=bool(previous and any(x in body for x in overlaps.get(e['page'],[])))
        e['previous']=previous['id'] if previous else ''
        e['reply']=''
        if e['kind']=='>' and previous and previous['kind']=='>' and previous['who']==e['to'] and e['who']==previous['to'] and e['to'] in names:
            e['reply']=previous['id']
        d=re.search(r'(约?[一二三四五六七八九十两几数0-9]+分钟)',body)
        e['duration']=d[1] if d and e['kind']=='-' and '开始十五分钟后' not in body else ''
        previous=e
for i in charts[1:]:ledger[i].append('座位图')
assert n==12 and all(s['events'] and s['end']<=273 for s in scenes)
assert len(set(s['title'] for s in scenes))==len(scenes)
for s in scenes:
    for r in s['reviews']: assert r['page']>=s['page']
missing=[i for i in range(11,274) if not ledger[i]]
print('Uncovered pages:',missing)
assert not missing
for i in range(1,11):ledger[i]=[('封面及出版信息' if i<5 else '目录' if i<7 else '序言与团体背景')+'，无现场动作']
def page_row(i):
    kinds=[]
    if i in charts:kinds.append('座位图')
    if any(x.endswith('复盘') for x in ledger[i]):kinds.append('作者复盘')
    if any(x.startswith('e') for x in ledger[i]):kinds.append('入组访谈' if i<40 else '现场及背景')
    method='图像核对和文字层比对' if i in charts else '文字层及页码检查'
    return f'{i}\t{len(pages[i])}\t{"/".join(kinds) or "前置材料"}\t{method}\t{" ".join(ledger[i])}'
(private/'coverage.tsv').write_text('PDF页\t正文字符数\t类型\t检查方式\t分类或记录位置\n'+'\n'.join(map(page_row,range(1,274))),encoding='utf-8-sig')
out=root/'src'/'data';out.mkdir(parents=True,exist_ok=True)
dump(out/'book.json',dict(scenes=scenes,seats=seats,charts=charts))
print(len(scenes),'scenes',len(ids)-len(scenes),'observations',sum(len(s['reviews']) for s in scenes),'reviews')
for n in range(13):print(n, len(catalog[n]),len([s for s in scenes if s['night']==n]))

