# STRINGRR – kytara a klávesy

Osobní aplikace na učení kytary a kláves: noty a akordy jedou po „dálnici“ (u kláves padají na klaviaturu) a aplikace poslouchá, co hraješ.

## Co umí
- **Kurzy** (Základy → První tóny → Melodie → Akordy → Rytmus), hvězdičky, XP, denní cíl a série dní
- **Rozpoznávání tónů i akordů** z mikrofonu, hodnocení načasování (Perfektní / Dobře / Vedle)
- **Čekat na mě**: hra se zastaví, dokud nezahraješ správně
- **Barvy = prsty** (kytara i klávesy), klíč je vidět i během hraní
- **Úsek**: táhni po časové ose (nebo tlačítko Úsek), úseky jdou pojmenovat a uložit; **Dokola** hraje pořád znovu s odpočtem
- **Obtížnost 1–3** u každé skladby: jen melodie → hlavní basy → celá úprava (u akordů: změny → čtvrtě → celý rytmus)
- **Akordy se směrem úderu a důrazy** (šipky ↓ ↑), volba rytmu v nastavení skladby
- **Klávesy**: vlastní kurzy, prstoklad pro obě ruce, vstup mikrofonem, přes MIDI (Chrome, Edge) nebo klepáním na obrazovku
- **Nápověda na klaviatuře**: celá barevná klávesa = hraj teď, štítek s číslem prstu = co přijde (tři nejbližší hmaty)
- **Náhled** (tlačítko v přehrávači, křížek na panelu nebo klávesa N): panel s hmatem jde schovat, tabulatura se roztáhne. Pamatuje se zvlášť pro kytaru a klávesy
- **Tři motivy**: Tmavý, Cyberpunk, Minimal (Nastavení)
- **Vlastní kategorie** a řazení písní (štítek u skladby)
- **Tempo** plynule 10–200 % nebo přímo v BPM, **metronom**, **Poslech** (aplikace zahraje ukázku)
- **Akordy**: základní, septakordy, barré, power akordy a všechny další tóniny, diagramy, přehrání a živá kontrola
- **Ladička** s ručičkou a referenčními tóny
- **Oblíbené** (srdíčko u skladby) a **Historie** (posledních 10 hraných skladeb) v Písních
- **Vlastní písně**: zápis tónů (`E4 G3:2`, `2/3`) nebo akordů (`Am:4 G*4`)
- Funguje offline (po prvním načtení), export a import postupu mezi zařízeními

## Písně a skladby (tři úrovně)
- **Klasika** – 380 celých skladeb velkých skladatelů (Bach, Mozart, Beethoven, Händel, Chopin, Schubert, Schumann, Vivaldi, Haydn, Grieg, Brahms, Satie, Joplin, Čajkovskij, Dvořák…) z **Mutopia Project** (volné licence). Skladby pro klavír, varhany nebo smyčce aplikace upravila pro kytaru: **melodie + basy**, transpozice do kytarové tóniny (C, G, D, A, E dur; a, e, d, h moll). Kytarové originály (Bachovy loutnové suity apod.) jsou beze změny.
- **Rock** – 19 klasik (Pink Floyd, Metallica, Eagles, Dylan, Nirvana, Beatles…) a **Blues** – 15 standardů a shuffle cvičení. U písní jsou **akordy a stavba písně** (sloka, refrén…), melodie a text kvůli autorským právům ne. Tempo je přibližné podle nahrávky.
- Každá položka má **obtížnost 1–5** a je rozdělená na **části** (u klasiky po taktech, u písní po sekcích). Postup: části po jedné → spojené celky → celá skladba.
- **Akordové tvary**: kde jdou tóny zahrát z tvaru akordu, je nad strunami **štítek akordu** a vpravo jeho diagram (i když mezi tóny akordu projde jeden dva cizí tóny).
- **Šipka** v seznamu pustí ukázku bez otevření tabulatury; dalším kliknutím ji zastavíš.
- **Tempo klasiky je originální** (podle zdroje). Zpomal si ho dole v přehrávači (10–200 %).
- Prstoklad (struna/pražec) navrhuje převodník automaticky – preferuje nízké polohy a akordové tvary.
- Databázi vyrábí skripty v `tools/` (viz `tools/mutopia/README.md`).

## Spuštění na PC
Dvojklik na **`spustit-na-PC.bat`**. Otevře se http://localhost:8765 (je potřeba Python).
Mikrofon na localhostu funguje bez HTTPS.

## Na iPhonu
Safari povolí mikrofon jen na adrese s **HTTPS**. Nejjednodušší je složku nahrát na bezplatný hosting:

- **Netlify Drop**: otevři https://app.netlify.com/drop a přetáhni tam celou složku `STRINGRR`. Dostaneš adresu `https://…netlify.app`.
- nebo **GitHub Pages** (repozitář → Settings → Pages).

Pak na iPhonu adresu otevři v Safari → **Sdílet → Přidat na plochu**. Aplikace se spouští na celou obrazovku jako normální appka.
Při prvním spuštění lekce povol mikrofon.

## Když mikrofon nereaguje
1. **Ladička** ukazuje pod ručičkou zelený pruh hlasitosti a název použitého mikrofonu. Když se pruh při hraní nehýbe, aplikace poslouchá špatný vstup.
2. **Nastavení → Mikrofon → Vstup**: vyber správný mikrofon (u notebooku obvykle „Mikrofonní pole“ / „Microphone Array“, ne „Stereo Mix“).
3. **Zesílení** zvyš (5–15×), když je pruh při hraní krátký.
4. **Automaticky nastavit**: 2 s buď potichu, aplikace si nastaví práh sama.
5. Windows: Nastavení → Ochrana osobních údajů → Mikrofon → povolit přístup aplikacím i prohlížeči. V prohlížeči ikonka zámku vlevo od adresy → Mikrofon → Povolit.

## Přidat písničku (Písně)
Napiš název → pusť si ukázky nahrávek (▶) → Vybrat tu správnou → pusť si ukázku variant akordů → Přidat.
- Názvy a ukázky nahrávek: iTunes Search. Akordy a stavba: komunitní databáze **Chordonomicon** (Hugging Face, licence CC BY-NC 4.0, jen nekomerčně), propojená přes ListenBrainz. Hledaný text se těmto službám posílá.
- Databáze má jen část známých písní. Proto aplikace akordy vždy i **odhadne z 30s ukázky** (durové a mollové, počítá se přímo v zařízení). Je to jen úsek písně a občas se splete. Nabídnou se i stejnojmenné písně od jiných interpretů (nemusí to být tatáž píseň).
- Tempo je **odhad** z 30s ukázky, občas poloviční nebo dvojnásobné (tlačítka ½× a 2×). Délky akordů jsou také přibližné; obojí jde upravit tužkou.
- S API klíčem Claude (Nastavení → Claude AI) zapíše aplikace i písně mimo databázi; u chráněných písní jen akordy. Platí se podle spotřeby.

## Nahrát Guitar Pro (tabulatura s melodií a basy)
Písně → **Nahrát Guitar Pro** → vyber soubor (.gp, .gpx, .gp5, .gp4, .gp3) → pusť si ukázku stop → Přidat.
- **Melodie a basy**: melodie z jedné stopy a hlavní basy z baskytary, prstoklad navrhne aplikace. Nabídne se, když soubor basu a vhodnou melodii má.
- **Jednotlivé stopy**: kytara a basa mají struny a pražce přesně podle souboru, u zpěvu a kláves je navrhne aplikace. Bicí se vynechávají.
- Repetice se rozepíšou, části skladby (Intro, Refrén…) se uloží jako úseky, tempo je ze souboru. Když ho skladba mění, hraje celá v tom hlavním.
- Přírazy, bendy a tlumené údery tabulatura neukazuje. MIDI zatím neumí.
- Soubor se zpracuje v zařízení a nikam se neposílá. Napoprvé je potřeba internet (načte se čtečka), pak to jde i offline.
- Soubory čte knihovna [alphaTab](https://github.com/CoderLine/alphaTab) 1.10.0 (MPL-2.0, beze změn ve `vendor/alphatab/`). Převod je v `js/gp.js`.

## Přidat celou složku (hromadně)
Písně → **Přidat celou složku** (na PC) → vyber složku → zvol Melodie a basy nebo Hlavní kytara → Přidat. V telefonu jde místo složky vybrat víc souborů přes Nahrát Guitar Pro.
- Berou se i podsložky. Stejný soubor se podruhé nepřidá, takže složku můžeš po doplnění spustit znovu.
- Skladby se zařadí do kategorie podle složky. Kategorii jde smazat i s vlastními skladbami v ní.
- Do telefonu: Nastavení → Exportovat, v telefonu Importovat → **Přidat jen skladby** (postup v telefonu zůstane).
- Zápisy skladeb jsou v IndexedDB (`stringrr`/`seq`), v localStorage jen údaje o nich (`ext: 1`).

## Tipy
- Hraj v tichu, telefon/notebook dej 30–80 cm od kytary.
- Když aplikace neslyší tiché tóny nebo naopak reaguje na šum, uprav **Nastavení → Práh hlasitosti** (je tam i měřák).
- Když hra hlásí pozdní zásahy, i když hraješ přesně, zvyš **Zpoždění mikrofonu** (Bluetooth sluchátka 150–250 ms).
- Postup se ukládá zvlášť v každém zařízení. Přenos udělej přes **Nastavení → Exportovat / Importovat**.
- Po úpravě souborů zvyš verzi v `sw.js` (např. `stringrr-v7` → `stringrr-v8`), aby se v telefonu načetla nová verze.
- Postup ze staré verze (Struna) se načte automaticky.
