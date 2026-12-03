# Struna – kytarová škola

Osobní aplikace na učení kytary: noty a akordy jedou po „dálnici“ šesti strun a aplikace přes mikrofon poslouchá, co hraješ.

## Co umí
- **Kurzy** (Základy → První tóny → Melodie → Akordy → Rytmus), hvězdičky, XP, denní cíl a série dní
- **Rozpoznávání tónů i akordů** z mikrofonu, hodnocení načasování (Perfektní / Dobře / Vedle)
- **Čekat na mě**: hra se zastaví, dokud nezahraješ správně
- **Tempo** 50–125 %, **metronom**, **Poslech** (aplikace zahraje ukázku)
- **Akordy**: diagramy, přehrání a živá kontrola „zahraj a já ti řeknu, jestli to sedí“
- **Ladička** s ručičkou a referenčními tóny
- **Vlastní písně**: zápis tónů (`E4 G3:2`, `2/3`) nebo akordů (`Am:4 G*4`)
- Funguje offline (po prvním načtení), export a import postupu mezi zařízeními

## Databáze skladeb (Písně → Skladby pro kytaru)
- 389 celých skladeb pro klasickou kytaru (Sor, Giuliani, Carcassi, Bach, Aguado, Tárrega, Carulli, Mertz, Horetzky…) z **Mutopia Project** (volné licence, CC BY-SA / public domain). Noty jsou ve složce `db/`.
- Každá skladba má **obtížnost 1–5** (podle hustoty tónů v originálním tempu, počtu souzvuků, poloh na hmatníku a přesunů ruky).
- Skladby jsou rozdělené na **části** (cca 15–25 s). Postup: části po jedné → spojené celky (dvojice, poloviny) → celá skladba.
- **Šipka** v seznamu pustí ukázku bez otevření tabulatury; dalším kliknutím ji zastavíš.
- **Tempo je originální** (podle zdroje). Zpomal si ho dole v přehrávači (25–125 %).
- Kde jdou tóny zahrát z tvaru otevřeného akordu, je nad strunami **štítek akordu** a vpravo jeho diagram.
- Prstoklad (struna/pražec) navrhuje převodník automaticky – preferuje nízké polohy a akordové tvary.
- Pár skladeb je v ladění **drop D** (6. struna na D) – je to u nich napsané.

## Spuštění na PC
Dvojklik na **`spustit-na-PC.bat`**. Otevře se http://localhost:8765 (je potřeba Python).
Mikrofon na localhostu funguje bez HTTPS.

## Na iPhonu
Safari povolí mikrofon jen na adrese s **HTTPS**. Nejjednodušší je složku nahrát na bezplatný hosting:

- **Netlify Drop**: otevři https://app.netlify.com/drop a přetáhni tam celou složku `YOUSICIAN`. Dostaneš adresu `https://…netlify.app`.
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
- Bez klíče hledá ve vestavěné knihovně (Mozart, Beethoven, Bach, Brahms, Dvořák, Grieg, Pachelbel…).
- S API klíčem Claude (Nastavení → Claude AI) zapíše i skladby, které v knihovně nejsou – jen volná díla (klasika, lidovky). Klíč získáš na https://console.anthropic.com → API Keys. Platí se podle spotřeby.

## Tipy
- Hraj v tichu, telefon/notebook dej 30–80 cm od kytary.
- Když aplikace neslyší tiché tóny nebo naopak reaguje na šum, uprav **Nastavení → Práh hlasitosti** (je tam i měřák).
- Když hra hlásí pozdní zásahy, i když hraješ přesně, zvyš **Zpoždění mikrofonu** (Bluetooth sluchátka 150–250 ms).
- Postup se ukládá zvlášť v každém zařízení. Přenos udělej přes **Nastavení → Exportovat / Importovat**.
- Po úpravě souborů zvyš verzi v `sw.js` (`struna-v1` → `struna-v2`), aby se v telefonu načetla nová verze.
