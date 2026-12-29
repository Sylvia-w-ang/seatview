"""Writes public/seats.js: each section's real rows and seat numbers, as published on rateyourseats.com's section pages.
Usage: python3 tools/seats.py FACTS.json, a file of {"NYK/201": {"rows": [the facts listed on the page], "say": [sentences that mention a number of seats]}}.

One line per section: rows|side|entrances|seats
  rows: labels from the front, "A-H,J-X". A - on its own is a row's space without seats
  side: R or L, where seat 1 is when you face the court
  seats: "A-B:1-16,C:4-14,D:1-24x16": rows A and B have seats 1 to 16; row D has 16 seats numbered between 1 and 24. "R2=18": row 2 has 18 seats, the rest is not published"""
import collections, json, re, sys

D = json.load(open(sys.argv[1])); AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
FLOOR = re.compile(r'^(FL|CS|TB|WC|RWC|LFL|LWC|RL|SRO|ADA|WCA|WCC)\d*$|^W\d+$|^\d+(W|WC|C|B)$')  # chairs on the floor, wheelchair platforms and standing room

def alphabet(at):
    """The letters this arena uses: a row like I is left out where the tables never have it, or where a list jumps over it."""
    seen, jump = set(), set()
    for k, v in D.items():
        if not k.startswith(at + '/'): continue
        for r in v['rows']:
            m = re.match(r'Rows? (\S+) ha', r)
            for t in ([m[1]] if m else []) + (re.search(r'labeled (.+)$', r)[1].split(', ') if 'are labeled' in r and ' seats' not in r else []):
                seen.update(c for c in re.split('-', t) if len(c) == 1 and c in AZ)
            if re.search(r'-H, J', r): jump.add('I')
    tables = sum(any(re.match(r'Rows? \S+ ha', r) for r in v['rows']) for k, v in D.items() if k.startswith(at + '/'))
    if tables > 9:
        single = collections.Counter(); wide = collections.Counter()
        for k, v in D.items():
            if k.startswith(at + '/'):
                for r in v['rows']:
                    if m := re.match(r'Rows? ([A-Z])(?:-([A-Z]))? ha', r):
                        a, b = AZ.index(m[1]), AZ.index(m[2] or m[1]); single[m[1]] += 1; single[m[2] or m[1]] += 1
                        for c in AZ[a + 1:b]: wide[c] += 1
        for c in 'IO': 
            if not single[c]: jump.add(c)
    return ''.join(c for c in AZ if c not in jump or c in seen)

def spread(t, az):
    """'A-D' as its rows."""
    m = re.match(r'^(\w+)-(\w+)$', t)
    if not m: return [t]
    a, b = m[1], m[2]
    if a.isdigit() and b.isdigit() and int(a) <= int(b): return [str(i) for i in range(int(a), int(b) + 1)]
    if len(a) == len(b) and len(set(a)) == len(set(b)) == 1 and a[0] in AZ and b[0] in AZ and a[0] <= b[0]: return [c * len(a) for c in AZ[AZ.index(a[0]):AZ.index(b[0]) + 1] if c in az or c in (a[0], b[0])]
    p, q = re.match(r'^([A-Z]+)(\d+)$', a), re.match(r'^([A-Z]+)(\d+)$', b)
    if p and q and p[1] == q[1] and int(p[2]) <= int(q[2]): return [f'{p[1]}{i}' for i in range(int(p[2]), int(q[2]) + 1)]
    return [a, b]

def place(l, az): return ('n', int(l)) if l.isdigit() else (len(l), az.index(l[0])) if len(set(l)) == 1 and l[0] in az else None

def pack(rows, az):
    out = []
    for l in rows:
        p = place(l, az) if l != '-' else None; q = place(out[-1][1], az) if out and out[-1][1] != '-' else None
        if p and q and p[0] == q[0] and p[1] == q[1] + 1: out[-1][1] = l
        else: out.append([l, l])
    return ','.join(a if a == b else f'{a}-{b}' for a, b in out)

out, stats = collections.defaultdict(dict), collections.Counter()
for at in sorted({k.split('/')[0] for k in D}):
    az = alphabet(at)
    for k, v in D.items():
        if not k.startswith(at + '/'): continue
        name = next((r for r in v['rows'] if re.search(r'(are|is) labeled ', r) and ' seat' not in r.split('labeled')[0]), None)
        if not name: continue
        rows = [l for t in name.split('labeled ')[1].split(', ') for l in spread(t, az)]; side = next((m[1] for r in v['rows'] if (m := re.search(r'lower number seats are on the (left|right)', r))), 'right')
        first = next((m[1] for r in v['rows'] if (m := re.match(r'(?:For basketball games, )?[Rr]ow (\S+) is usually the first row(?: for basketball games)?$', r)) and 'basketball' in r), None)
        if first in rows: rows = rows[rows.index(first):]
        doors = next((re.split(r', | and ', m[1]) for r in v['rows'] if (m := re.search(r'entrances? to this section (?:is|are) located at Rows? (.+)$', r, re.I))), []) or []
        kept = []
        for l in rows:
            if FLOOR.match(l):
                if kept and kept[-1] != '-': kept.append('-')
                continue
            real = next((x for x in reversed(kept) if x != '-'), None); p, q = place(l, az), place(real, az) if real else None
            if p and q and p[0] == q[0] and kept[-1] != '-' and 1 < p[1] - q[1] < 8: kept += ['-'] * (p[1] - q[1] - 1)
            if l not in kept: kept.append(l)
        while kept and kept[-1] == '-': kept.pop()
        while kept and kept[0] == '-': kept.pop(0)
        if not kept: continue
        seats = []
        for r in v['rows']:
            if m := re.match(r'Rows? (\S+) ha(?:s|ve) (\d+) seats? labeled (\d+)(?:-(\d+))?$', r):
                n, a, b = int(m[2]), int(m[3]), int(m[4] or m[3]); ends = m[1].split('-'); got = [l for l in (kept[kept.index(ends[0]):kept.index(ends[-1]) + 1] if ends[0] in kept and ends[-1] in kept else spread(m[1], az)) if l in kept and l != '-']
                if got and b - a + 1 >= n: seats.append(f"{pack(got, az).replace(',', '+')}:{a}-{b}" + (f'x{n}' if b - a + 1 != n else ''))
        if seats: stats['tables'] += 1
        else:
            sec = k.split('/')[1]
            for s in v['say']:
                m = re.search(r'(?:total of|There are|has|find) (?:a total of )?(\d+) (?:total )?seats in (?:Section (\w+),? )?Row (\w+)', s); m = m and (m[1], m[2], m[3])
                if not m and (q := re.search(r'Section (\w+),? Row (\w+) has (?:a total of )?(\d+) seats', s)): m = (q[3], q[1], q[2])
                if m and (m[1] or sec) == sec and m[2] in kept and 1 < int(m[0]) < 40: seats = [f'R{m[2]}={m[0]}']; stats['one row'] += 1; break
        out[at][k.split('/')[1]] = f"{pack(kept, az)}|{side[0].upper()}|{','.join(d for d in doors if d in kept)}|{','.join(seats)}".rstrip('|'); stats['sections'] += 1
    out[at][''] = ''.join(c for c in AZ if c not in az)
with open('public/seats.js', 'w') as f:
    f.write('// Every section\'s real rows and, where they are published, its seat numbers. Written by tools/seats.py, which explains the format, from facts on rateyourseats.com.\n// The entry without a name lists the letters an arena skips.\nexport const SEATS = {\n')
    for at in sorted(out): f.write(f'  {at}: ' + json.dumps(out[at], separators=(',', ':')) + ',\n')
    f.write('};\n')
print(dict(stats), {a: s[''] for a, s in out.items() if s['']})
