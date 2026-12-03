"""STRINGRR – rockové a bluesové písně: akordy a stavba písně (bez melodie a textu).

Každá píseň: sekce (název, takty). Takt = jeden akord ('G'), nebo dva akordy po půl taktu ('G/D'),
nebo '%' = stejný akord jako v předchozím taktu. Údery: 'q' = každá doba, 'h' = na 1 a 3, 'w' = jednou za takt,
'd' = na 1 a 4 (6/8). Tempo je přibližné tempo nahrávky (ta=1).
Blues shuffle ('shuffle') se generuje jako tóny: bas + kvinta/sexta na dvou nejtlustších strunách.
Výstup: seznam položek pro db/index.js a texty db/p/<id>.txt (volá export.py).
"""

ROCK = [
    dict(id='rk01', t="Knockin' on Heaven's Door", c='Bob Dylan', y='1973', bpm=69, sig=4, st='q', form=[
        ('Sloka', 'G D Am % G D C %', 2), ('Refrén', 'G D Am % G D C %', 2), ('Sloka', 'G D Am % G D C %', 2), ('Refrén', 'G D Am % G D C %', 2)]),
    dict(id='rk02', t='Wish You Were Here', c='Pink Floyd', y='1975', bpm=60, sig=4, st='h', form=[
        ('Intro', 'Em7 G Em7 G Em7 A7sus4 Em7 A7sus4 G %', 1), ('Sloka', 'C D Am G D C Am G', 1), ('Mezihra', 'Em7 G Em7 G Em7 A7sus4 Em7 A7sus4 G %', 1),
        ('Sloka', 'C D Am G D C Am G', 1), ('Mezihra', 'Em7 G Em7 G Em7 A7sus4 Em7 A7sus4 G %', 1), ('Sloka', 'C D Am G D C Am G', 1)]),
    dict(id='rk03', t='Comfortably Numb', c='Pink Floyd', y='1979', bpm=64, sig=4, st='h', form=[
        ('Sloka', 'Bm % A % G % Em Bm', 2), ('Refrén', 'D A D A C G C G', 1), ('Refrén – konec', 'D A D A C G C G C G A %', 1),
        ('Sloka', 'Bm % A % G % Em Bm', 2), ('Refrén', 'D A D A C G C G', 1), ('Refrén – konec', 'D A D A C G C G C G A %', 1)]),
    dict(id='rk04', t='Nothing Else Matters', c='Metallica', y='1991', bpm=142, sig=6, st='d', form=[
        ('Intro', 'Em % % % Em % % %', 1), ('Sloka', 'Em D/C Em D/C Em D/C Em %', 1), ('Přechod', 'C A D % C A D % C A D % Em %', 1),
        ('Sloka', 'Em D/C Em D/C Em D/C Em %', 1), ('Přechod', 'C A D % C A D % C A D % Em %', 1),
        ('Refrén', 'C G B7 % C G B7 % C G B7 % C G B7 % Em %', 1), ('Závěr', 'Em D/C Em D/C Em %', 1)]),
    dict(id='rk05', t='Hotel California', c='Eagles', y='1976', bpm=74, sig=4, st='q', form=[
        ('Sloka', 'Bm F# A E G D Em F#', 2), ('Refrén', 'G D F# Bm G D Em F#', 1), ('Sloka', 'Bm F# A E G D Em F#', 2), ('Refrén', 'G D F# Bm G D Em F#', 1)]),
    dict(id='rk06', t="Sweet Child O' Mine", c="Guns N' Roses", y='1987', bpm=125, sig=4, st='q', tip='Nahrávka je laděná o půl tónu níž.', form=[
        ('Sloka', 'D % C % G % D %', 2), ('Refrén', 'A % C % D %', 2), ('Sloka', 'D % C % G % D %', 2), ('Refrén', 'A % C % D %', 2)]),
    dict(id='rk07', t='Zombie', c='The Cranberries', y='1994', bpm=84, sig=4, st='q', form=[
        ('Sloka', 'Em C G D', 4), ('Refrén', 'Em C G D', 4), ('Sloka', 'Em C G D', 4), ('Refrén', 'Em C G D', 4)]),
    dict(id='rk08', t='Creep', c='Radiohead', y='1992', bpm=92, sig=4, st='q', form=[
        ('Sloka', 'G B C Cm', 4), ('Refrén', 'G B C Cm', 4), ('Sloka', 'G B C Cm', 2), ('Refrén', 'G B C Cm', 4)]),
    dict(id='rk09', t='Free Bird', c='Lynyrd Skynyrd', y='1973', bpm=60, sig=4, st='h', form=[
        ('Sloka', 'G D Em % F C D %', 2), ('Refrén', 'F C D % F C D %', 1), ('Sloka', 'G D Em % F C D %', 2), ('Refrén', 'F C D % F C D %', 1)]),
    dict(id='rk10', t='Sweet Home Alabama', c='Lynyrd Skynyrd', y='1974', bpm=98, sig=4, st='q', form=[
        ('Intro', 'D C/G', 4), ('Sloka', 'D C/G', 8), ('Refrén', 'D C/G', 4), ('Sloka', 'D C/G', 8), ('Refrén', 'D C/G', 4)]),
    dict(id='rk11', t='Bad Moon Rising', c='Creedence Clearwater Revival', y='1969', bpm=179, sig=4, st='h', form=[
        ('Sloka', 'D A/G D % D A/G D %', 2), ('Refrén', 'G % D % A G D %', 2), ('Sloka', 'D A/G D % D A/G D %', 2), ('Refrén', 'G % D % A G D %', 2)]),
    dict(id='rk12', t='Have You Ever Seen the Rain', c='Creedence Clearwater Revival', y='1970', bpm=116, sig=4, st='q', form=[
        ('Sloka', 'C % C % G % C %', 2), ('Refrén', 'F G C C/Am F G C C/Am F G C %', 1),
        ('Sloka', 'C % C % G % C %', 2), ('Refrén', 'F G C C/Am F G C C/Am F G C %', 1)]),
    dict(id='rk13', t='Hey Joe', c='Jimi Hendrix', y='1966', bpm=82, sig=4, st='q', form=[
        ('Sloka', 'C/G D/A E %', 4), ('Sloka', 'C/G D/A E %', 4), ('Sloka', 'C/G D/A E %', 4)]),
    dict(id='rk14', t='Smells Like Teen Spirit', c='Nirvana', y='1991', bpm=117, sig=4, st='q', form=[
        ('Intro', 'F5/Bb5 Ab5/Db5', 4), ('Sloka', 'F5/Bb5 Ab5/Db5', 6), ('Před refrénem', 'F5/Bb5 Ab5/Db5', 4), ('Refrén', 'F5/Bb5 Ab5/Db5', 8)]),
    dict(id='rk15', t='Let It Be', c='The Beatles', y='1970', bpm=73, sig=4, st='q', form=[
        ('Sloka', 'C G Am F C G F/C C', 2), ('Refrén', 'Am G F C C G F/C C', 1), ('Sloka', 'C G Am F C G F/C C', 2), ('Refrén', 'Am G F C C G F/C C', 2)]),
    dict(id='rk16', t='Wonderful Tonight', c='Eric Clapton', y='1977', bpm=96, sig=4, st='q', form=[
        ('Intro', 'G D C D', 2), ('Sloka', 'G D C D', 4), ('Most', 'C D G D Em C D G %', 1), ('Sloka', 'G D C D', 4)]),
    dict(id='rk17', t='Wild Thing', c='The Troggs', y='1966', bpm=105, sig=4, st='q', form=[
        ('Refrén', 'A/D E/D', 4), ('Sloka', 'A/D E/D', 4), ('Refrén', 'A/D E/D', 4)]),
    dict(id='rk18', t='Boulevard of Broken Dreams', c='Green Day', y='2004', bpm=83, sig=4, st='q', form=[
        ('Sloka', 'Em G D A', 4), ('Refrén', 'C G D Em', 3), ('Sloka', 'Em G D A', 4), ('Refrén', 'C G D Em', 3)]),
    dict(id='rk19', t='Rockin\' in the Free World', c='Neil Young', y='1989', bpm=122, sig=4, st='q', form=[
        ('Sloka', 'Em D/C Em D/C', 4), ('Refrén', 'G D C Em', 2), ('Sloka', 'Em D/C Em D/C', 4), ('Refrén', 'G D C Em', 2)]),
]

BLUES = [
    dict(id='bl01', t='Sweet Home Chicago', c='Robert Johnson', y='1936', bpm=100, sig=4, st='q', form=[
        ('12 taktů (1. kolo)', 'E7 A7 E7 % A7 % E7 % B7 A7 E7 B7', 1), ('12 taktů (2. kolo)', 'E7 A7 E7 % A7 % E7 % B7 A7 E7 B7', 1),
        ('12 taktů (3. kolo)', 'E7 A7 E7 % A7 % E7 % B7 A7 E7 B7', 1)]),
    dict(id='bl02', t='Crossroads', c='Robert Johnson / Cream', y='1936 / 1968', bpm=120, sig=4, st='q', form=[
        ('12 taktů (1. kolo)', 'A % % % D % A % E D A E', 1), ('12 taktů (2. kolo)', 'A % % % D % A % E D A E', 1), ('12 taktů (3. kolo)', 'A % % % D % A % E D A E', 1)]),
    dict(id='bl03', t='The Thrill Is Gone', c='B. B. King', y='1969', bpm=92, sig=4, st='q', form=[
        ('12 taktů (1. kolo)', 'Bm % % % Em % Bm % G F# Bm %', 1), ('12 taktů (2. kolo)', 'Bm % % % Em % Bm % G F# Bm %', 1), ('12 taktů (3. kolo)', 'Bm % % % Em % Bm % G F# Bm %', 1)]),
    dict(id='bl04', t='Pride and Joy', c='Stevie Ray Vaughan', y='1983', bpm=117, sig=4, st='q', tip='Nahrávka je laděná o půl tónu níž.', form=[
        ('12 taktů (1. kolo)', 'E7 % % % A7 % E7 % B7 A7 E7 B7', 1), ('12 taktů (2. kolo)', 'E7 % % % A7 % E7 % B7 A7 E7 B7', 1)]),
    dict(id='bl05', t='Red House', c='Jimi Hendrix', y='1967', bpm=60, sig=4, st='q', tip='Pomalé blues. Nahrávka je laděná o půl tónu níž.', form=[
        ('12 taktů (1. kolo)', 'B7 E7 B7 % E7 % B7 % F#7 E7 B7 F#7', 1), ('12 taktů (2. kolo)', 'B7 E7 B7 % E7 % B7 % F#7 E7 B7 F#7', 1)]),
    dict(id='bl06', t='Before You Accuse Me', c='Bo Diddley / Eric Clapton', y='1957', bpm=125, sig=4, st='q', form=[
        ('12 taktů (1. kolo)', 'E7 A7 E7 % A7 % E7 % B7 A7 E7 B7', 1), ('12 taktů (2. kolo)', 'E7 A7 E7 % A7 % E7 % B7 A7 E7 B7', 1)]),
    dict(id='bl07', t='Hoochie Coochie Man', c='Muddy Waters', y='1954', bpm=70, sig=4, st='q', tip='16 taktů: 8 taktů „stop-time“ na A7, pak závěr jako u 12taktového blues.', form=[
        ('Stop-time', 'A7 % % % % % % %', 1), ('Závěr', 'D7 % A7 % E7 D7 A7 E7', 1), ('Stop-time', 'A7 % % % % % % %', 1), ('Závěr', 'D7 % A7 % E7 D7 A7 E7', 1)]),
    dict(id='bl08', t='Key to the Highway', c='Big Bill Broonzy / Eric Clapton', y='1940', bpm=120, sig=4, st='q', tip='Osmitaktové blues.', form=[
        ('8 taktů', 'E B7 A7 % E B7 E B7', 3)]),
    dict(id='bl09', t='Stormy Monday', c='T-Bone Walker', y='1947', bpm=60, sig=4, st='q', tip='Zjednodušeno – originál používá jazzové akordy.', form=[
        ('12 taktů (1. kolo)', 'G7 C7 G7 % C7 % G7 % D7 C7 G7 D7', 1), ('12 taktů (2. kolo)', 'G7 C7 G7 % C7 % G7 % D7 C7 G7 D7', 1)]),
    dict(id='bl10', t="Ain't No Sunshine", c='Bill Withers', y='1971', bpm=78, sig=4, st='q', form=[
        ('Sloka', 'Am Em/G Am %', 4), ('Sloka', 'Am Em/G Am %', 4)]),
    dict(id='bl11', t='St. James Infirmary', c='lidová (tradicionál)', y='', bpm=70, sig=4, st='q', form=[
        ('Sloka', 'Am E7 Am % Am Dm Am % Am E7 Am % Am E7 Am %', 3)]),
    dict(id='bl12', t='Dům U vycházejícího slunce', c='lidová (tradicionál)', y='', bpm=80, sig=3, st='w', form=[
        ('Sloka', 'Am C D F Am C E %', 2), ('Konec sloky', 'Am C D F Am E Am E', 2)]),
    dict(id='bl13', t='Blues v E – shuffle', c='cvičení', y='', bpm=100, sig=4, st='shuffle', key='E', tip='Klasický bluesový doprovod: bas a nad ním kvinta a sexta. Swingový rytmus – první osmina delší.', form=[
        ('12 taktů', 'E A E % A % E % B A E B', 2)]),
    dict(id='bl14', t='Blues v A – shuffle', c='cvičení', y='', bpm=100, sig=4, st='shuffle', key='A', tip='Stejný doprovod jako v E, jen o strunu výš.', form=[
        ('12 taktů', 'A D A % D % A % E D A E', 2)]),
    dict(id='bl15', t='Mollové blues v Am', c='cvičení', y='', bpm=80, sig=4, st='q', form=[
        ('12 taktů', 'Am % % % Dm % Am % E7 Dm Am E7', 2)]),
]

BARRE = {'F#', 'F#m', 'F#7', 'Bm', 'B', 'Bb', 'Gm', 'Cm', 'F5', 'Bb5', 'Ab5', 'Db5', 'G5', 'C5', 'B5', 'F#5'}
# shuffle: (struna basu 6/5/4, pražec basu) – kvinta o 2 pražce výš, sexta o 4 na vedlejší struně
SHUF = {'E': (6, 0), 'A': (5, 0), 'D': (4, 0), 'B': (5, 2)}


def bars_of(form):
    """-> [(název sekce, [takt, …])], takt = [(akord, doby_podíl 0..1)]"""
    out = []
    prev = None
    for name, s, rep in form:
        bars = []
        for tok in s.split() * rep:
            if tok == '%': tok = prev
            prev = tok
            ch = tok.split('/')
            bars.append([(c, 1 / len(ch)) for c in ch])
        out.append((name, bars))
    return out


def fmt(x):
    s = ('%.3f' % x).rstrip('0').rstrip('.')
    return s[1:] if s.startswith('0.') else s or '0'


def bar_seq(bar, sig, st):
    toks = []
    for ch, part in bar:
        beats = sig * part
        if st == 'shuffle':
            s, f = SHUF[ch]
            for k in range(int(beats)):
                six = 4 if k % 2 else 2
                for d in ('.667', '.333'):
                    toks.append('%d/%d:%s+%d/%d:%s' % (s, f, d, s - 1, f + six, d))
            continue
        if st == 'q': toks.append('%s*%d' % (ch, beats) if beats == int(beats) and beats > 1 else '%s:%s' % (ch, fmt(beats)))
        elif st == 'h' and beats >= 4: toks.append('%s:2 %s:2' % (ch, ch))
        elif st == 'd' and beats >= 6: toks.append('%s:3 %s:3' % (ch, ch))
        else: toks.append('%s:%s' % (ch, fmt(beats)))
    return ' '.join(toks)


def build(song, cat):
    secs = bars_of(song['form'])
    sig, st = song['sig'], song['st']
    seq, segs, names, n = [], [], [], 0
    chords = []
    for name, bars in secs:
        a = n + 1
        for bar in bars:
            seq.append(bar_seq(bar, sig, st)); n += 1
            chords += [c for c, p in bar]
        segs.append([a, n]); names.append(name)
    changes = sum(1 for x, y in zip(chords, chords[1:]) if x != y)
    sec = round(n * sig * 60 / song['bpm'])
    distinct = sorted(set(chords), key=chords.index)
    rate = changes / max(sec, 1)
    barre = [c for c in distinct if c in BARRE]
    d = 1 + (1 if len(distinct) > 4 else 0) + (1 if barre else 0) + (1 if len(barre) >= 2 else 0) + (1 if rate > 0.45 else 0) + (0.5 if 'F' in distinct else 0)
    if st == 'shuffle': d = 2
    lv = max(1, min(5, int(round(d))))
    # učební celky: každá odlišná sekce jednou + celá píseň
    seen, su = {}, []
    for (a, b), nm in zip(segs, names):
        key = (nm.split(' (')[0], tuple(seq[a - 1:b]))
        if key in seen: continue
        seen[key] = 1
        su.append([a, b, nm])
    e = dict(id=song['id'], t=song['t'], c=song['c'], y=song['y'], cat=cat, kind='notes' if st == 'shuffle' else 'chords',
             lv=lv, d=round(d, 2), bpm=song['bpm'], sig=sig, bars=n, sec=sec, segs=segs, su=su, chs=distinct, ta=1)
    if song.get('tip'): e['tip'] = song['tip']
    if sig == 6: e['u8'] = 1
    k = ' '.join([song['t'], song['c'], ' '.join(names), 'rock' if cat == 'rock' else 'blues'])
    return e, ' '.join(seq), k


def all_songs():
    return [build(s, 'rock') for s in ROCK] + [build(s, 'blues') for s in BLUES]


if __name__ == '__main__':
    for e, seq, k in all_songs():
        print(e['id'], e['lv'], e['bars'], e['sec'], e['chs'], seq[:80])
