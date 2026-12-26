# 地図の道がつながっているか（サーバー不要）：入口から壁を通らずに歩いて、村人のとなり・出来事のマスかとなりまで行けるか。行けなければ rc=1
import json, re, pathlib, collections, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
W = json.loads((ROOT / 'data' / 'world.json').read_text(encoding='utf-8'))
BLOCK = set(re.findall(r"'([^']*)'", re.search(r"const BLOCK = new Set\(\[([^\]]*)\]\)", (ROOT / 'js' / 'field3d.js').read_text(encoding='utf-8')).group(1)))
maps = W['maps']; entries = collections.defaultdict(set); src = collections.defaultdict(list)   # 入口と、その入口がどこから来たか
def entry(mid, x, y, who):
    entries[mid].add((x, y)); src[(mid, x, y)].append(who)
entry(W['start']['map'], W['start']['x'], W['start']['y'], 'world.start')
inn = W['start'].get('inn')
if inn: entry(inn['map'], inn['x'], inn['y'], '宿屋')
for mid, M in maps.items():
    for e in M.get('events', []):
        to = e.get('to')
        if to in maps and e.get('tx') is not None: entry(to, e['tx'], e['ty'], f'{mid} の出口')
for f in W.get('floors', []) or []:
    if f.get('map') in maps and f.get('x') is not None: entry(f['map'], f['x'], f['y'], 'floors')
def walk(M, starts):
    T = M['tiles']; npc = {(n['x'], n['y']) for n in M.get('npcs', [])}; seen = set(); q = collections.deque()
    ok = lambda x, y: 0 <= y < len(T) and 0 <= x < len(T[y]) and T[y][x] not in BLOCK and (x, y) not in npc
    for s in starts:
        if ok(*s): seen.add(s); q.append(s)
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + dx, y + dy)
            if n not in seen and ok(*n): seen.add(n); q.append(n)
    return seen
bad = []; total = 0
for (mid, x, y), who in src.items():   # 入口のマスが、地図の中で歩ける所か（壁や村人の上に着かないか）
    T = maps[mid]['tiles']; npc = {(n['x'], n['y']) for n in maps[mid].get('npcs', [])}
    if not (0 <= y < len(T) and 0 <= x < len(T[y])): bad.append(f'{mid}: 入口 ({x},{y}) が地図の外 ← {", ".join(who)}')
    elif T[y][x] in BLOCK: bad.append(f'{mid}: 入口 ({x},{y}) が壁「{T[y][x]}」の上 ← {", ".join(who)}')
    elif (x, y) in npc: bad.append(f'{mid}: 入口 ({x},{y}) が村人の上 ← {", ".join(who)}')
for mid, M in maps.items():
    st = entries.get(mid)
    if not st: bad.append(f'{mid}: 入口が見つからない（どこからも来られない地図か、道具の数え漏れ）'); continue
    seen = walk(M, st)
    if not seen: bad.append(f'{mid}: 入口 {sorted(st)} がどれも歩けない所'); continue
    near = lambda x, y: any((x + dx, y + dy) in seen for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    for i, n in enumerate(M.get('npcs', [])):
        total += 1
        if not near(n['x'], n['y']): bad.append(f"{mid}: 村人{i} ({n['x']},{n['y']}) のとなりまで行けない")
    for i, e in enumerate(M.get('events', [])):
        if e.get('x') is None: continue
        total += 1
        if (e['x'], e['y']) not in seen and not near(e['x'], e['y']): bad.append(f"{mid}: 出来事{i} {e.get('type')}:{e.get('id') or e.get('to') or ''} ({e['x']},{e['y']}) まで行けない")
print('地図', len(maps), '入口', len(src), '調べた村人・出来事', total, '行けない', len(bad))
for b in bad: print(' ', b)
raise SystemExit(1 if bad else 0)
