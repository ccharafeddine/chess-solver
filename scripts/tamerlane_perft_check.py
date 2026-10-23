#!/usr/bin/env python3
# Separately written Tamerlane move counter, used to cross-check the perft
# numbers in src/tamerlane/rules.test.ts (Fairy-Stockfish has no Tamerlane support).
# Usage: python3 scripts/tamerlane_perft_check.py "<position text>" <depth>
"""Independent Tamerlane move counter (written separately from rules.ts) used to
cross-check perft counts. Board: dict (file, rank) -> (side, type-name)."""
import sys
WC, BC = (11, 1), (-1, 8)
def on_main(f, r): return 0 <= f < 11 and 0 <= r < 10
ROYAL = {'K', 'H', 'A'}
PROMO = {'PK': 'H', 'PF': 'F', 'PV': 'V', 'PG': 'G', 'PT': 'T', 'PN': 'N', 'PR': 'R', 'PE': 'E', 'PC': 'C', 'PW': 'W'}
LEAP = {'F': [(1,1),(1,-1),(-1,1),(-1,-1)], 'V': [(1,0),(-1,0),(0,1),(0,-1)],
        'N': [(a,b) for a in (-2,-1,1,2) for b in (-2,-1,1,2) if abs(a)!=abs(b)],
        'E': [(a,b) for a in (-2,2) for b in (-2,2)],
        'C': [(a,b) for a in (-3,-1,1,3) for b in (-3,-1,1,3) if {abs(a),abs(b)}=={1,3}],
        'W': [(2,0),(-2,0),(0,2),(0,-2)]}
KDIRS = [(a,b) for a in (-1,0,1) for b in (-1,0,1) if (a,b)!=(0,0)]

# Rank (0-based, White's view) of the pawn of kings' start square; set by parse().
KP_RANK = 2

def parse(fen):
    global KP_RANK
    fields = fen.split()
    rows, turn, swaps, cits = fields[:4]
    array = fields[4] if len(fields) > 4 else 'masculine'
    assert array in ('masculine', 'feminine', 'third'), array
    KP_RANK = 2 if array == 'masculine' else 1
    B = {}
    for i, row in enumerate(rows.split('/')):
        r = 9 - i; f = 0; j = 0
        while j < len(row):
            if row[j].isdigit():
                k = j
                while k < len(row) and row[k].isdigit(): k += 1
                f += int(row[j:k]); j = k; continue
            if row[j] in 'Pp':
                tok = row[j:j+2]; j += 2
            else:
                tok = row[j]; j += 1
            B[(f, r)] = (1 if tok[0].isupper() else -1, tok.upper()); f += 1
    c = cits.split(',')
    if c[0] != '-': B[WC] = (1 if c[0][0].isupper() else -1, c[0].upper())
    if c[1] != '-': B[BC] = (1 if c[1][0].isupper() else -1, c[1].upper())
    return B, (1 if turn == 'w' else -1), set(swaps.replace('-', ''))

def last(side): return 9 if side == 1 else 0
def immune(B, sq):
    return sq in (WC, BC) or B[sq][1] == 'P1'

def targets(B, sq):
    """Squares the piece on sq attacks / may move to (ignoring own-piece blocking at landing)."""
    side, t = B[sq]; f, r = sq; out = []
    if t in ROYAL:
        for a, b in KDIRS:
            g = (f+a, r+b)
            if on_main(*g): out.append(g)
        return out
    if t in LEAP:
        return [(f+a, r+b) for a, b in LEAP[t] if on_main(f+a, r+b)]
    if t == 'R':
        for a, b in LEAP['V']:
            k = 1
            while on_main(f+a*k, r+b*k):
                out.append((f+a*k, r+b*k))
                if (f+a*k, r+b*k) in B: break
                k += 1
        return out
    if t == 'T':
        for a, b in LEAP['F']:
            k = 1
            while on_main(f+a*k, r+b*k):
                if k >= 2: out.append((f+a*k, r+b*k))
                if (f+a*k, r+b*k) in B: break
                k += 1
        return out
    if t == 'G':
        for a, b in LEAP['F']:
            d = (f+a, r+b)
            if not on_main(*d) or d in B: continue
            for sa, sb in ((a, 0), (0, b)):
                k = 1
                while on_main(d[0]+sa*k, d[1]+sb*k):
                    s2 = (d[0]+sa*k, d[1]+sb*k)
                    if k >= 3: out.append(s2)
                    if s2 in B: break
                    k += 1
        return out
    if t == 'P1': return []
    # pawn: attack squares only
    return [(f+a, r+side) for a in (-1, 1) if on_main(f+a, r+side)]

def attacked(B, sq, by):
    if sq in (WC, BC): return False
    for s, (side, t) in list(B.items()):
        if side != by: continue
        if s in (WC, BC):  # an adventitious king in its citadel still attacks next to it
            if t in ROYAL and max(abs(s[0]-sq[0]), abs(s[1]-sq[1])) == 1: return True
            continue
        if sq in targets(B, s): return True
    return False

def royals(B, side): return [s for s, (sd, t) in B.items() if sd == side and t in ROYAL]

def piece_moves(B, sq):
    """List of (newBoard, swapUsed) results for the piece on sq (pseudo-legal)."""
    side, t = B[sq]; f, r = sq; res = []
    def land_ok(g):
        if g not in B: return True
        if B[g][0] == side: return False
        return not immune(B, g)
    def go(g, newt):
        nb = dict(B); del nb[sq]; nb[g] = (side, newt); res.append(nb)
    if t in ROYAL:
        for a, b in KDIRS:
            g = (f+a, r+b)
            if g in (WC, BC):
                if g in B: continue
                if t == 'K' and g == (BC if side == 1 else WC): go(g, t)
                if t == 'A' and g == (WC if side == 1 else BC): go(g, t)
            elif on_main(*g) and land_ok(g): go(g, t)
        return res
    if t in LEAP or t in ('R', 'T', 'G'):
        for g in targets(B, sq):
            if land_ok(g): go(g, t)
        return res
    if t == 'P1':
        for g in ((a, b) for a in range(11) for b in range(10)):
            if g == sq: continue
            if g in B and (B[g][1] in ROYAL or B[g][1] == 'P1'): continue
            nb = dict(B); del nb[sq]; nb[g] = (side, 'P2')
            hits = [h for h in ((g[0]-1, g[1]+side), (g[0]+1, g[1]+side)) if on_main(*h) and h in nb and nb[h][0] == -side and not immune(nb, h)]
            if not hits: continue
            ok = len(hits) >= 2 or len(piece_moves(nb, hits[0])) == 0
            if ok: res.append(nb)
        return res
    # pawns
    def step(g):
        nb = dict(B); del nb[sq]
        if g[1] != last(side): nb[g] = (side, t); res.append(nb); return
        if t == 'PP': nb[g] = (side, 'P1')
        elif t == 'P3': nb[g] = (side, 'A')
        elif t == 'P2':
            home = (5, KP_RANK) if side == 1 else (5, 9 - KP_RANK)
            if home in B and B[home][1] in ROYAL: return
            nb.pop(g, None); nb[home] = (side, 'P3')
        else: nb[g] = (side, PROMO[t])
        res.append(nb)
    g = (f, r+side)
    if on_main(*g) and g not in B: step(g)
    for a in (-1, 1):
        g = (f+a, r+side)
        if on_main(*g) and g in B and B[g][0] != side and not immune(B, g): step(g)
    return res

def legal(B, turn, swaps):
    if B.get(BC) == (1, 'K') or B.get(WC) == (-1, 'K'): return []
    out = []
    for sq in [s for s in B if B[s][0] == turn]:
        for nb in piece_moves(B, sq):
            out.append((nb, swaps))
    me = 'w' if turn == 1 else 'b'
    rs = royals(B, turn)
    if me in swaps and len(rs) == 1 and B[rs[0]][1] == 'K' and attacked(B, rs[0], -turn):
        k = rs[0]
        for s, (sd, t) in list(B.items()):
            if sd != turn or t in ROYAL or s in (WC, BC) or t == 'P1': continue
            if t.startswith('P') and k[1] == last(turn): continue
            nb = dict(B); nb[k], nb[s] = B[s], B[k]
            out.append((nb, swaps - {me}))
    good = []
    for nb, sw in out:
        rs = royals(nb, turn)
        if len(rs) >= 2 or (len(rs) == 1 and not attacked(nb, rs[0], -turn)): good.append((nb, sw))
    return good

def perft(B, turn, swaps, d):
    if d == 0: return 1
    ms = legal(B, turn, swaps)
    if d == 1: return len(ms)
    return sum(perft(nb, -turn, sw, d-1) for nb, sw in ms)

if __name__ == '__main__':
    fen = sys.argv[1]; depth = int(sys.argv[2])
    B, turn, swaps = parse(fen)
    for d in range(1, depth+1): print(d, perft(B, turn, swaps, d), flush=True)
