# ゲームが外から読みこむもの（サーバー不要）。index.html・js・css・sw.js・manifest の中の http(s):// を数え、表に無いものがあれば rc=1
# 表に入れるのは、ユーザーが入れたもの・読みこまずに文字として書いているだけのもの。足すときは理由を書く
import re, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
OK = {
 'https://kenji111w-tech.github.io/kit/kyuppo-brand.js': 'キュッポ工房の帯（2026-12-13 ユーザーの依頼で入れた。「通信なし」の説明との食いちがいは判断待ち1で、12-23「そのままに」）',
}
files = [ROOT / 'index.html', ROOT / 'sw.js'] + sorted((ROOT / 'js').glob('*.js')) + sorted((ROOT / 'css').glob('*.css')) + sorted(ROOT.glob('manifest*.json'))
found, bad = collections.Counter(), []
for f in files:
    if not f.exists(): continue
    for i, line in enumerate(f.read_text(encoding='utf-8', errors='replace').split('\n'), 1):
        s = line.strip()
        if s.startswith('//') or s.startswith('*') or s.startswith('<!--'): continue   # 注釈の中の URL は読みこまない
        for u in re.findall(r'https?://[^\s"\'`<>)]+', line):
            found[u] += 1
            if u not in OK: bad.append(f'{f.relative_to(ROOT)}:{i} {u}')
print('外の URL', sum(found.values()), '種類', len(found), '表に無い', len(bad))
for u, n in found.items(): print(f'  {n} {u}  ', OK.get(u, '（表に無い）'))
for b in bad[:20]: print('  ', b)
raise SystemExit(1 if bad else 0)
