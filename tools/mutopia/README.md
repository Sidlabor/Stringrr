# Databáze skladeb STRINGRR

Výsledek: `db/index.js` (seznam) a `db/p/<id>.txt` (zápis každé skladby).

## Klasika (Mutopia Project)
Spouštěj z pracovní složky (mimo aplikaci), skripty volej s cestou:

1. `python crawl2.py work/catalog.json BachJS,MozartWA,BeethovenLv,…` – katalog vybraných skladatelů (všechny nástroje)
2. `python dl2.py work` – MIDI do `work/mid/`
3. `python arrange.py work` – kytarové aranžmá: melodie (horní hlas) + bas (celý, nebo zjednodušený na dobu),
   transpozice do kytarové tóniny, tóny mimo rozsah se překládají po oktávách. Kytarové originály jdou přes
   `convert.convert_m` beze změny. Výstup `work/arranged.json`.
4. `python export2.py work <složka aplikace>` – výběr (slavné skladby napřed, limity na skladatele, bez partů
   jednotlivých nástrojů a duplicit), české názvy, úrovně 1–5, části, akordové tvary (`chords.py`), rock a blues
   z `tools/songs/songs.py` a ručně přepsaná `petite_piece.txt`.

`chords.py` jde pustit na jakýkoli zápis: `relabel(seq, sig)` vloží `[Akord] … [-]` a tóny akordu přesune do tvaru.
Tvarů je stejně jako v `js/data.js` (CHORD_LIST) – při změně uprav obě místa.

Zápis tónů: `struna/pražec:délka`, souzvuk `1/0:.5+5/3:1`, `~0.5` = další úder o 0,5 doby později, `[Am]` začátek akordového tvaru, `[-]` konec.
Tempo je vždy originální z MIDI (u MIDI bez tempa je příznak `nt`).

## Rock a blues
`tools/songs/songs.py`: akordy a stavba písní (sekce, údery). Jen akordy – melodie a texty jsou chráněné autorským právem.
Tempo je přibližné podle nahrávky (`ta`).

Starší skripty `crawl.py`, `dl.py`, `survey.py`, `export.py` vyráběly původní databázi sólových kytarových skladeb.
