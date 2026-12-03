"""Simulace hry s tetřívkem (oko bere v js/vrchol.js): jak často vyhraje náhodný klikač proti rozumnému hráči.

Pravidla jsou tu opsaná z vrchol.js (balíček, total, isOko, tetřívek táhne do 17, na 17–18 ješitně dál, remíza =
další kolo, po prohře jde tetřívka vyzvat znovu). Když se pravidla ve hře změní, změnit i tady.
Výsledek 2026-12-03: náhodné klikání vyhraje do 3 vyzvání v 61–70 %, nejlepší strategie (táhnout do 14) v 89 %,
průměrně 3,6 proti 1,9 vyzvání. Rozdíl je malý, proto hra působí náhodně (Daniel 2026-12-03, lekce
v ~/.claude/HRA-POINT-AND-CLICK.md).

Spuštění:  python tools/sim_tetrivek.py
"""
import random

VALUES = [7, 8, 9, 10, 2, 11] * 3  # 3 barvy po 6 kartách
DECK = [('c', v) for v in VALUES] + [('joker', 1)]


def total(cards):
    t = sum(v for k, v in cards if k != 'joker')
    if any(k == 'joker' for k, _ in cards):
        t += 11 if t + 11 <= 21 else 1
    return t


def is_oko(cards):
    return len(cards) == 2 and all(k != 'joker' and v == 11 for k, v in cards)


def round_(policy, grouse_wins, rng):
    """Vrátí 'hero' | 'grouse' | None (remíza = hned další kolo)."""
    deck = DECK[:]
    rng.shuffle(deck)
    hero = [deck.pop()]
    while True:  # tah kluka
        if not policy(hero, rng):
            break
        hero.append(deck.pop())
        if is_oko(hero):
            return 'hero'
        if total(hero) > 21:
            return 'grouse'
    greed = 0.3 + 0.2 * min(2, grouse_wins)
    g = []
    while True:
        t = total(g)
        if is_oko(g) or t >= 19 or (t >= 17 and rng.random() > greed):
            break
        g.append(deck.pop())
        if total(g) > 21:
            break
    h, gt = total(hero), total(g)
    if is_oko(g) or (gt <= 21 and gt > h):
        return 'grouse'
    if gt > 21 or h > gt:
        return 'hero'
    return None


def match(policy, rng):
    """Kolik vyzvání (zápasů) potřebuje, než poprvé vyhraje; kol celkem."""
    tries = rounds = 0
    grouse_wins = 0
    while True:
        tries += 1
        while True:
            rounds += 1
            r = round_(policy, grouse_wins, rng)
            if r:
                break
        if r == 'hero':
            return tries, rounds
        grouse_wins += 1


def clicker(p_draw):
    return lambda hand, rng: rng.random() < p_draw


def threshold(n):
    return lambda hand, rng: total(hand) < n


if __name__ == '__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    rng = random.Random(1)
    N = 20000
    rows = [('náhodně klikám (2/3 táhnout: ocas + karta, 1/3 stačí)', clicker(2 / 3)),
            ('náhodně klikám 50/50', clicker(0.5)),
            ('hned „stačí“', threshold(0))]
    rows += [(f'táhnu do {n}', threshold(n)) for n in range(12, 21)]
    for name, pol in rows:
        first = sum(1 for _ in range(N) if round_(pol, 0, rng) == 'hero') / N
        ms = [match(pol, rng) for _ in range(N)]
        avg = sum(t for t, _ in ms) / N
        p1 = sum(1 for t, _ in ms if t == 1) / N
        p3 = sum(1 for t, _ in ms if t <= 3) / N
        print(f'{name:58s} výhra v 1. kole {first:5.1%}  vyzvání do výhry ø{avg:4.1f}  do 1: {p1:5.1%}  do 3: {p3:5.1%}')
