# STRINGRR v1.1 – požadované změny a jejich stav

Stav k 27. 12. 2026.

- **Hotovo** = naprogramované a vyzkoušené v prohlížeči.
- **Zveřejněno** = už běží na webu, a tedy i v telefonu.

## Nové ve verzi 1.1

| # | Požadavek | Stav | Zveřejněno |
|---|---|---|---|
| 1 | Možnost schovat náhled akordu vpravo při přehrávání, aby nezmenšoval tabulaturu | Hotovo | Ano |
| 2 | U kláves ukazovat přímo na klaviatuře, kde a jakým prstem hrát, i s budoucími tóny | Hotovo | Ano |
| 3 | Zrušit spojení tónů linkou na tabulatuře | Hotovo | Ano |

**1. Schování náhledu**
- Tlačítko **Náhled** v přehrávači, křížek na panelu nebo klávesa **N**.
- Po schování se tabulatura roztáhne na celou šířku. Název akordu zůstává nad tabulaturou.
- Volba se pamatuje, zvlášť pro kytaru a klávesy. U kláves je panel na začátku schovaný, protože nápověda je přímo na klaviatuře.

**2. Nápověda na klaviatuře**
- Celá barevná klávesa = hraj teď. Barva a číslo = prst.
- Štítek s číslem = co přijde. Ukazují se tři nejbližší hmaty: čím menší a světlejší štítek, tím později.
- Nejbližší klávesa se postupně vybarvuje, jak se blíží její čas.
- Bílý štítek s barevným obrysem = levá ruka, plný = pravá.
- Klávesa, kterou právě držíš, je šedá, aby se nepletla s barvou prstu.
- Stejný hmat několikrát za sebou se v nápovědě ukáže jen jednou.

**3. Tóny bez spojovací linky**
- Svislá linka mezi tóny, které se hrají najednou, je pryč. Současné tóny poznáš podle toho, že jsou přesně pod sebou.
- Vodorovný pruh za tónem zůstává, ukazuje jeho délku.

## Předchozí požadavky

| # | Požadavek | Stav | Zveřejněno |
|---|---|---|---|
| 1 | Barva noty podle prstu, klíč viditelný i při hraní | Hotovo | Ano |
| 2 | Označit problémový úsek a trénovat jen ten | Hotovo | Ano |
| 3 | Po konci úseku hrát dokola | Hotovo | Ano |
| 4 | Tempo posuvníkem i napsanou hodnotou | Hotovo | Ano |
| 5 | Motivy Tmavý, Cyberpunk, Minimal | Hotovo | Ano |
| 6 | Snadné přidání písničky podle názvu, výběr z variant | Hotovo, s omezením (níže) | Ano |
| 7 | Akordy: důraz, směr úderu, živější zvuk | Hotovo | Ano |
| 8 | Vlastní kategorie a řazení písní | Hotovo | Ano |
| 9 | Nastavení obtížnosti (jen melodie, basy později) | Hotovo | Ano |
| 10 | Klávesy ve více úrovních obtížnosti | Hotovo | Ano |

## Známá omezení
- Databáze akordů zná zhruba polovinu moderních písní.
- Tempo přidaných písní a délky akordů jsou odhad. Tempo opraví tlačítka ½× a 2×.
- Při jednom úderu na takt aplikace občas nepozná C dur hned po Em.
- MIDI nefunguje na iPhonu.

## Zatím nevyzkoušeno
- Skutečná kytara a klávesy přes mikrofon
- Skutečné MIDI klávesy
- Zápis písní přes Claude AI (potřebuje API klíč)
- iPhone
