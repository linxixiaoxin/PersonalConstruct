"""Build an offline application archive and a web-root-only static archive."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root=Path(__file__).resolve().parent.parent
static=[p.relative_to(root) for p in (root/'dist').rglob('*') if p.is_file()]
assert Path('dist/index.html') in static
for p in static:
    assert p.suffix in ('.js','.css','.svg','.png','.woff2','.html')
    if p.suffix=='.png':
        assert p.name.startswith('portraits-')
    else:
        data=(root/p).read_text(encoding='utf8')
        assert not any(mark in data for mark in [str(root),root.as_posix(),str(Path.home()),Path.home().as_posix(),'file://','private/pages','忘忧十二夜：存在主义团体小组的故事.pdf'])
files=[Path(f) for f in [
    '启动网页.cmd','启动局域网联机.cmd','table.html','world/party.mjs','world/tables.mjs','launch.mjs','server.mjs','README.md','验收记录.md','package.json',
    'pnpm-lock.yaml','pnpm-workspace.yaml','tsconfig.json','vite.config.ts','index.html',
    'qa/check.mjs','qa/study.mjs','qa/process.mjs','qa/people.mjs','qa/nav.mjs','qa/world.mjs','qa/lab.mjs','qa/table.mjs','world/routes.mjs','world/auth.mjs','.gitignore','src/data/book.json','src/portraits.png',
    'scripts/compile.py','scripts/anchors.json','scripts/test_data.py','scripts/audit.py','scripts/package.py',
    'scripts/01.txt','scripts/02.txt','scripts/03.txt','scripts/04.txt'
]]
files.extend(p.relative_to(root) for p in (root/'src').rglob('*') if p.suffix in ('.ts','.tsx','.css'))
for name,paths,base in [('忘忧十二夜-多人推演版-完整工程.zip',files+static,Path('.')),('忘忧十二夜-多人推演版-静态网页.zip',static,Path('dist'))]:
    with ZipFile(root/name,'w',ZIP_DEFLATED,compresslevel=8) as archive:
        for rel in sorted(paths):
            assert all(x not in rel.parts for x in ('private','node_modules','tmp','results'))
            archive.write(root/rel,rel.relative_to(base).as_posix())
    with ZipFile(root/name) as archive:
        assert archive.testzip() is None
        assert len(archive.namelist())==len(paths)
        assert 'index.html' in archive.namelist()
        print(name,len(paths),'files, validated', (root/name).stat().st_size,'bytes')

