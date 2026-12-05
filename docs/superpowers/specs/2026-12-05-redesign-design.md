# Triedny fond – redizajn rozhrania

Dátum: 2026-12-05
Stav: **na schválenie**
Nadväzuje na: `docs/navrh.md` (pôvodný návrh, funkčné pravidlá ostávajú v platnosti)

## 1. Zámer a prečo

Učiteľ appku vyskúšal a vzhľad sa mu „absolútne nepáči". Chce **moderný, tmavší a farebnejší** vzhľad, **premyslenú logiku obrazoviek** a **tlačidlo na úpravu zbierky**. Najčastejšie robí dve veci: **odklikáva platby** a **zapisuje výdavky s fotkou dokladu**. Tieto dve veci majú byť najrýchlejšie.

## 2. Ciele, ne-ciele, anti-ciele

**Ciele**
- Po otvorení vidím stav peňazí a môžem hneď odklikávať.
- Výdavok s fotkou zapíšem v telefóne na pár ťuknutí.
- Zbierku a výdavok môžem upraviť, zbierku aj zmazať (s ochranou).
- Jednotný tmavý a farebný vzhľad, dobre čitateľný v telefóne aj na PC.

**Ne-ciele**
- Žiadna zmena dát, výpočtov, databázy, prihlásenia ani hostingu.
- Žiadna svetlá téma ani prepínač tém.
- Žiadna nová knižnica komponentov (rozhodnutie: vlastné CSS).
- Žiadne nové funkcie okrem úpravy a mazania uvedených nižšie.

**Anti-ciele**
- Pekný vzhľad, ale pomalšie odklikávanie než dnes.
- Úprava zbierky, ktorá rozhádže zostatky (zaplatené sumy prestanú sedieť so sumou zbierky).
- Omylom zmazaná zbierka alebo platba.

## 3. Rozhodnutia

**Rozhodol učiteľ**
- Vzhľad: tmavší, moderný, farebnejší.
- Úvodná obrazovka podľa návrhu **C**: dva farebné zostatky, najnovšia otvorená zbierka s menami ako bublinami (ťuk = zaplatil), posledné pohyby.
- Zvyčajne je otvorená jedna zbierka naraz.
- Výdavok: po ťuknutí na „＋ Výdavok" sa hneď otvorí fotoaparát, potom suma, popis, fond (naposledy použitý), dátum dnešný. Doklad sa dá doplniť aj neskôr.
- Pri názve zbierky je ceruzka s úpravou (názov, suma, fond, deti), uzatvorenie a zmazanie.
- Cesta: prerobiť obrazovky na mieste, vlastné CSS.

**Moje rozhodnutia (učiteľ ich môže zmeniť)**
- Spodná lišta: **Domov, Zbierky, Peniaze, Viac**. Peniaze = výdavky, fondy a pohyby, prehľad na dieťa. Viac = žiaci, nastavenia, export, odhlásenie.
- Tlačidlo „＋ Výdavok 📷" je plávajúce a vidno ho na Domov, Zbierky a Peniaze.
- Pri viacerých otvorených zbierkach je hlavná tá najnovšia, ostatné sú malé riadky pod ňou.
- Farby: pozadie tmavomodré (~#0f1220), karty ~#1a1e33, zostatok Tr. fondu fialovo-modrý prechod, Terénne dni oranžový prechod, príjem a zaplatené zelená (~#2ee6a6), výdavok oranžová (~#ff7a59). Presné odtiene doladím pri stavbe.
- Pravidlá úpravy zbierky, aby sa zostatky nerozhádzali:
  - **Názov**: vždy.
  - **Suma na dieťa a fond**: len kým nikto nezaplatil (zaplatené príjmy majú uloženú sumu a fond).
  - **Pridanie dieťaťa**: vždy. **Odobratie**: len ak dieťa ešte nezaplatilo.
  - **Zmazanie zbierky**: len ak nemá žiadne platby ani výdavky. Inak appka vysvetlí, čo ju drží, a ponúkne uzatvorenie.
  - **Uzatvorená zbierka** sa neupravuje (ostáva ako doteraz).
  - Každé zmazanie sa potvrdzuje.
- Úprava výdavku (suma, dátum, popis, fond, zbierka, fotky) využíva existujúcu funkciu `updateExpense`. Zmazanie výdavku tiež už existuje.
- Do dátového rozhrania pribudnú dve operácie: úprava a zmazanie zbierky. Ich pravidlá platia aj na úrovni databázy, nielen v obrazovke.

## 4. Obmedzenia

- Slovenské rozhranie, mobil ako prvý, PC ako rozšírenie (max. šírka obsahu, rovnaké ovládanie).
- Ťukacie plochy aspoň 44 px. Dostatočný kontrast textu na tmavom pozadí.
- Zostáva Vite + React + TypeScript, Supabase, GitHub Pages. Existujúce testy musia ostať zelené, nové funkcie sa pridávajú s testami.
- PWA farba témy a pozadia sa upraví na tmavú.

## 5. Prístupy

| Prístup | Výsledok |
|---|---|
| **1. Prerobiť obrazovky na mieste, vlastné CSS** | **Vybraný.** Najmenej práce, žiadne nové závislosti, testy ostávajú. |
| 2. Hotová knižnica komponentov (Tailwind a pod.) | Zamietnuté: veľa závislostí pre osem obrazoviek. |
| 3. Napísať appku odznova | Zamietnuté: zahodilo by sa overené. |

## 6. Ponechané na staviteľa

- Presné odtiene, písmo, zaoblenia, animácie (jemné, nesmú spomaliť odklikávanie).
- Rozloženie obrazoviek Zbierky, Peniaze, Viac v rovnakom štýle ako Domov.
- Presný text a správanie potvrdzovacích okien.
- Ako sa na PC využije širšia obrazovka (napr. dvojstĺpcové rozloženie).

## 7. Kritérium hotového

- Po otvorení vidím zostatky oboch fondov, najnovšiu otvorenú zbierku s bublinami a posledné pohyby.
- Ťuknutím na meno označím platbu, druhým ťuknutím (s potvrdením) ju zruším.
- Z „＋ Výdavok" sa otvorí fotoaparát a výdavok s dokladom uložím na pár ťuknutí.
- Zbierku môžem upraviť a (ak je prázdna) zmazať. Výdavok môžem upraviť.
- Úprava, ktorá by rozhádzala zostatky, sa nedá urobiť a appka povie prečo.
- Vzhľad je tmavý a farebný na všetkých obrazovkách vrátane prihlásenia.
- Všetky testy prechádzajú, appka je nasadená.
