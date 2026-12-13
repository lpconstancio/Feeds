import re, sys, datetime as dt
src, out_csv, out_review = sys.argv[1:4]
HDR = re.compile(r'^‎?\[(\d\d)/(\d\d)/(\d\d), (\d\d):(\d\d):(\d\d)\] ([^:]+): ?(.*)$')
msgs = []
for line in open(src, encoding='utf-8'):
    line = line.rstrip('\n')
    m = HDR.match(line)
    if m:
        d, mo, y, H, M, S, who, text = m.groups()
        msgs.append({'ts': dt.datetime(2000+int(y), int(mo), int(d), int(H), int(M)), 'who': who, 'text': text})
    elif msgs:
        msgs[-1]['text'] += ' ' + line
TIME = re.compile(r'(?<!\d)(\d{1,2})\s*[h:]\s*(\d{2})(?!\d)')
SIDE = re.compile(r'\b(esq\w*|dir\w*)\b', re.I)
SKIP = re.compile(r'ibopr|brufeno|paracetamol|tomei|vit c|deleted|omitted|http', re.I)
VAGUE = re.compile(r'deve ter|mais ou menos|nao anotei|n[aã]o vi', re.I)

def clean(t):
    t = t.replace('<This message was edited>', '').replace('‎', '')
    return re.sub(r'(?<=\d)\s*am\b', '', t, flags=re.I).strip()

def at(ts, h, m, ref):
    d = dt.datetime(ts.year, ts.month, ts.day, h, m)
    if d > ref + dt.timedelta(minutes=30): d -= dt.timedelta(days=1)
    return d

feeds, review, open_start = [], [], None   # open_start: dict(start, side, ts, who, text)
def close_open(reason):
    global open_start
    if open_start:
        review.append((open_start['ts'], 'no end time (duration unknown)', open_start['text']))
    open_start = None

for m in msgs:
    ts = m['ts']; t = clean(m['text'])
    if ts < dt.datetime(2026, 10, 12) or not t or SKIP.search(t): continue
    times = [(int(a), int(b)) for a, b in TIME.findall(t)]
    sides = SIDE.findall(t)
    side = ('left' if sides[0].lower().startswith('esq') else 'right') if sides else None
    is_end = bool(re.match(r'^(agora |continuou |foi )?(ate|até)\s*\d', t, re.I)) or (not side and re.fullmatch(r'[\W]*\d{1,2}\s*[h:]\s*\d{2}\W*', t) is not None)
    fm = re.match(r'^(\d{1,2})\s*[h:]\s*(\d{2})\s*-\s*(esq\w*|dir\w*)\s*-\s*(\d{1,2})(?:\s*h)?(?!\s*[h:]?\s*\d)', t, re.I)
    if fm and len(times) == 1:
        times = [times[0], (int(fm.group(4)), 0)]
    if open_start and not side and len(times) == 1 and is_end:
        h, mi = times[0]
        s = open_start['start']
        e = dt.datetime(s.year, s.month, s.day, h, mi)
        if e < s: e += dt.timedelta(days=1)
        dur = (e - s).total_seconds() / 60
        if 0 < dur <= 40:
            feeds.append({'start': s, 'side': open_start['side'], 'min': max(1, round(dur)), 'who': open_start['who']})
        else:
            review.append((open_start['ts'], 'end time looks wrong (%d min)' % dur, open_start['text'] + '  ->  ' + t))
        open_start = None
        continue
    if side and len(times) == 2 and not VAGUE.search(t):
        close_open('')
        s = at(ts, *times[0], ts); e = dt.datetime(s.year, s.month, s.day, *times[1])
        if e < s: e += dt.timedelta(days=1)
        dur = (e - s).total_seconds() / 60
        if 0 < dur <= 40:
            feeds.append({'start': s, 'side': side, 'min': max(1, round(dur)), 'who': m['who']})
        else:
            review.append((ts, 'duration looks wrong (%d min)' % dur, t))
        continue
    if side and len(times) == 1 and not VAGUE.search(t):
        close_open('')
        open_start = {'start': at(ts, *times[0], ts), 'side': side, 'ts': ts, 'who': m['who'], 'text': t}
        continue
    if side or re.search(r'\bml\b|extra[ií]|extra[cç]|bomba|mamadeira|mamou|\bate\b|\baté\b', t, re.I) or (len(times) and re.search(r'mam|bico|peito', t, re.I)):
        review.append((ts, 'not understood', t))
    if open_start and (ts - open_start['ts']).total_seconds() > 45 * 60: close_open('')
close_open('')

# Remove duplicates: same side within 5 minutes (both parents often wrote the same feed)
feeds.sort(key=lambda f: f['start'])
kept = []
for f in feeds:
    dup = next((k for k in kept if k['side'] == f['side'] and abs((k['start'] - f['start']).total_seconds()) <= 300), None)
    if dup:
        if f['min'] > dup['min']: dup['min'] = f['min']
    else: kept.append(f)
with open(out_csv, 'w', encoding='utf-8', newline='') as fh:
    fh.write('date,time,type,minutes,ml\n')
    for f in kept:
        fh.write('%s,%s,%s,%d,0\n' % (f['start'].strftime('%Y-%m-%d'), f['start'].strftime('%H:%M'), f['side'], f['min']))
review.sort()
with open(out_review, 'w', encoding='utf-8') as fh:
    fh.write('Lines NOT imported (check by hand if you want them in the log)\n\n')
    for ts, why, t in review:
        fh.write('%s  [%s]  %s\n' % (ts.strftime('%d/%m %H:%M'), why, t.replace('\n', ' ')[:140]))
print('parsed', len(feeds), 'kept after de-dup', len(kept), 'review lines', len(review))
print('first', kept[0]['start'], 'last', kept[-1]['start'])
from collections import Counter
print(Counter(r[1].split(' (')[0] for r in review))
