# Převodník Mutopia → Struna

Stáhne sólové kytarové skladby z Mutopia Project (MIDI + LilyPond) a vyrobí `db/index.js` a `db/p/*.txt`.

Spouštěj ze složky, která obsahuje podsložku `mut/` s těmito skripty (cesty jsou relativní):

1. `python mut/crawl.py` – katalog (`mut/catalog.json`)
2. `python mut/dl.py` – MIDI do `mut/mid/` (zdrojové `.ly` pro předtakty do `mut/ly/`)
3. `python mut/survey.py` – přehled rozsahů a tempa (`mut/survey.json`)
4. `python mut/convert.py` – prstoklad (Viterbi přes polohy ruky), souzvuky s basy, akordové tvary `[C] … [-]`, obtížnost
5. `python mut/export.py <složka aplikace>` – úrovně 1–5, části, české názvy, zápis do `db/`

Zápis tónů: `struna/pražec:délka`, souzvuk `1/0:.5+5/3:1`, `~0.5` = další úder o 0,5 doby později, `[Am]` začátek akordového tvaru, `[-]` konec.
Tempo je vždy originální z MIDI.
