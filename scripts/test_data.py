"""Regression checks using a disposable copy of the annotations and blank pages."""
from tempfile import TemporaryDirectory
from pathlib import Path
import json
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
with TemporaryDirectory(prefix='twelve-test-') as work:
    test = Path(work)
    src = test / 'scripts'
    src.mkdir()
    for path in (root / 'scripts').iterdir():
        if path.is_file() and path.suffix in ('.py', '.json', '.txt'):
            shutil.copy2(path, src / path.name)
    (test / 'private').mkdir()
    (test / 'private/pages.json').write_text(json.dumps([None]+['']*273),encoding='utf8')
    def compile_test(expect_success=True):
        out=subprocess.run([sys.executable, str(src/'compile.py')],cwd=test,capture_output=True)
        assert (out.returncode==0)==expect_success, out.stderr[-240:]
        return (test/'src/data/book.json').read_bytes()

    baseline=compile_test()
    assert (root/'src/data/book.json').read_bytes()==baseline
    textfile=src/'01.txt'
    source=textfile.read_text(encoding='utf8')
    key='X:ZQ又看向对面的张孤单和权灵感'
    def update(replacement):
        assert source.count(key)==1
        textfile.write_text(source.replace(key,replacement),encoding='utf8')
    def lookup(blob):
        return next(x['id'] for s in json.loads(blob)['scenes'] for x in s['events'] if x['page']==45 and x['who']=='X' and x['to']=='ZQ')
    previous=lookup(baseline)
    update('X+仅用于测试插入;'+key)
    assert lookup(compile_test())==previous
    changed='X:ZQ望向对面的两位成员'
    update(changed)
    aliases=src/'anchors.json'
    pins=json.loads(aliases.read_text(encoding='utf8'))
    pins['e/1/45/'+changed]=previous
    aliases.write_text(json.dumps(pins,ensure_ascii=False),encoding='utf8')
    assert lookup(compile_test())==previous
    update(key+';'+key)
    compile_test(False)
    update('Y*无效的人物与动作')
    compile_test(False)
    print('PASS deterministic build, inserted step, corrected description, duplicate and unknown actor')

