# STRINGRR – kytarová škola

Osobní aplikace na učení kytary: noty a akordy jedou po „dálnici“ šesti strun a aplikace přes mikrofon poslouchá, co hraješ.

## Co umí
- **Kurzy** (Základy → První tóny → Melodie → Akordy → Rytmus), hvězdičky, XP, denní cíl a série dní
- **Rozpoznávání tónů i akordů** z mikrofonu, hodnocení načasování (Perfektní / Dobře / Vedle)
- **Čekat na mě**: hra se zastaví, dokud nezahraješ správně
- **Tempo** 25–125 %, **metronom**, **Poslech** (aplikace zahraje ukázku)
- **Akordy**: 44 tvarů (základní, septakordy, barré, power akordy), diagramy, přehrání a živá kontrola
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
- **Tempo klasiky je originální** (podle zdroje). Zpomal si ho dole v přehrávači (25–125 %).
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

## Chat „Najdi skladbu“ (Písně)
- Bez klíče hledá ve vestavěné knihovně (skladatel, název, „rock“, „blues“, „lehká klasika“…).
- S API klíčem Claude (Nastavení → Claude AI) zapíše i skladby, které v knihovně nejsou – jen volná díla (klasika, lidovky). Klíč získáš na https://console.anthropic.com → API Keys. Platí se podle spotřeby.

## Tipy
- Hraj v tichu, telefon/notebook dej 30–80 cm od kytary.
- Když aplikace neslyší tiché tóny nebo naopak reaguje na šum, uprav **Nastavení → Práh hlasitosti** (je tam i měřák).
- Když hra hlásí pozdní zásahy, i když hraješ přesně, zvyš **Zpoždění mikrofonu** (Bluetooth sluchátka 150–250 ms).
- Postup se ukládá zvlášť v každém zařízení. Přenos udělej přes **Nastavení → Exportovat / Importovat**.
- Po úpravě souborů zvyš verzi v `sw.js` (`stringrr-v1` → `stringrr-v2`), aby se v telefonu načetla nová verze.
- Postup ze staré verze (Struna) se načte automaticky.
