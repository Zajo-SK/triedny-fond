# Triedny fond – návrh

Dátum: 2026-12-04
Stav: **na schválenie**

## 1. Zámer a prečo

Učiteľ spravuje peniaze triedy: **Tr. fond** a **fond na terénne dni**. Chce mať poriadok v peniazoch aj v dokladoch. Potrebuje zapisovať príjmy a výdavky, ku každému výdavku pripojiť fotku dokladu a vždy vedieť, kto už zaplatil, kde sú peniaze a koľko sa minulo na dieťa.

Appka je len pre jedného používateľa (učiteľa). Rodičia ani iní učitelia do nej nevstupujú. Beží na PC aj v telefóne s rovnakými údajmi.

## 2. Ciele, ne-ciele, anti-ciele

**Ciele**
- Zostatok každého fondu je kedykoľvek presný a zrozumiteľný.
- Zbierka (napr. školský výlet) sa zakladá raz a platby sa len odklikávajú.
- Doklad k výdavku sa dá vyfotiť a uložiť priamo z telefónu.
- Prehľad výdavkov na dieťa.
- Presun zvyšku zbierky do iného fondu jedným potvrdením.

**Ne-ciele (vedome nerobíme)**
- Žiadny prístup pre rodičov, žiadne zdieľanie, žiadne viac používateľov.
- Žiadne napojenie na banku ani online platby.
- Žiadne čiastočné platby, splátky a zľavy. Každé dieťa platí plnú sumu zbierky.
- Žiadna ďalšia agenda (známky, dochádzka).

**Anti-ciele (zlyhanie, aj keď appka „funguje")**
- Čísla, ktoré nesedia (zostatok ≠ príjmy − výdavky).
- Strata dokladov alebo údajov.
- Zadávanie, ktoré je pomalšie než zápis do zošita. Odklikávanie a zápis výdavku v telefóne musia byť rýchle.

## 3. Čo appka robí

### Fondy
Dva fondy od začiatku: **Tr. fond** a **Terénne dni**. Každý má zostatok = príjmy − výdavky (vrátane presunov).

### Žiaci
Jeden zoznam žiakov pre celú triedu. Možno pridať, premenovať a **archivovať** žiaka (ten, kto odíde, ostane v starých záznamoch, ale nezobrazuje sa v nových zbierkach).

### Zbierka
Založenie: názov (napr. „Školský výlet"), suma na dieťa, fond, do ktorého patrí. V zozname žiakov sa odklikáva, kto už zaplatil. Zbierku možno založiť pre všetkých žiakov, alebo pre vybraných (výlet, na ktorý ide len časť triedy).

- Odkliknutie vytvorí príjem do fondu s dátumom a menom žiaka. Príjem sa **nezadáva dvakrát**.
- Odznačenie (omyl) príjem zruší.
- Prehľad zbierky: koľko sa vyzbieralo, koľko detí ešte chýba.

### Výdavok
Suma, dátum, popis, fond a **jedna alebo viac fotiek dokladu**. Výdavok sa môže viazať na zbierku (napr. lístky na výlet), ale nemusí (bežný nákup do fondu). Výdavky nie sú viazané na konkrétne dieťa.

### Bežný príjem
Príjem, ktorý nepatrí do zbierky (suma, dátum, od koho – žiak alebo voľný text, fond).

### Uzatvorenie zbierky a presun zvyšku
Zvyšok = vyzbierané − výdavky viazané na zbierku (príklad: vybralo sa 7,50 €/dieťa, minulo sa 7 €, zvyšok 0,50 €/dieťa). Pri uzatvorení appka **navrhne sumu, ktorú učiteľ pred potvrdením môže upraviť**, a cieľový fond (predvolene Tr. fond). Presun sa zapíše v oboch fondoch ako dvojica záznamov (výdavok/príjem) s poznámkou „Presun zo zbierky X", prepojená medzi sebou.

### Prehľady
- Zostatok každého fondu a zoznam pohybov (filter: fond, zbierka, obdobie).
- **Výdavky na dieťa**: výdavky zbierky ÷ počet detí, ktoré sa zbierky zúčastnili. Za fond ako celok: výdavky ÷ počet aktívnych žiakov. Ide o jednoduchú aritmetiku a v appke sa má dať vidieť, z akých čísel vznikla.
- Zbierky: otvorené / uzatvorené.

## 4. Obmedzenia

- Funguje v prehliadači na PC aj v telefóne, v telefóne sa dá pridať ako ikona na plochu.
- Rovnaké údaje na oboch zariadeniach, preto online úložisko.
- Prístup chránený prihlásením jedného používateľa.
- Peniaze sa ukladajú v celých centoch (nie desatinné čísla), aby zostatky vždy sedeli. Mena: euro.
- Slovenské rozhranie.
- Fotky z mobilu sa pred uložením zmenšia, aby úložisko nerástlo.
- Osobné údaje detí: vedome minimum (viď rozhodnutia nižšie).

## 5. Prístupy, ktoré sme zvažovali

| | Prístup | Výsledok |
|---|---|---|
| **A** | Vlastná webová appka + online databáza a úložisko fotiek | **Vybraný.** Rovnaké údaje na PC aj v telefóne, pohodlné odklikávanie. Cena: závislosť od online služby (pre jedného používateľa zadarmo). |
| B | Webová appka s údajmi len v prehliadači | Zamietnuté: údaje by neboli spoločné pre PC a telefón a hrozila by strata údajov aj fotiek. |
| C | Hotový nástroj (Google Tabuľky + Disk) | Zamietnuté: odklikávanie, uzatváranie zbierok a presuny by boli neohrabané, najmä v telefóne. |

Učiteľ vybral **A**.

## 6. Rozhodnutia

**Rozhodol učiteľ**
- Appka len pre neho, bez rodičov.
- Zbierky: názov + suma na dieťa, odklikávanie kto zaplatil.
- Každý platí plnú sumu, žiadne čiastočné platby.
- Výdavky nie sú viazané na dieťa, prehľad výdavkov na dieťa je počítaný.
- Výlet môže byť len pre časť triedy; na dieťa sa rátajú len zúčastnené deti.
- Zvyšok zbierky sa dá presunúť do Tr. fondu (prípadne iného fondu).
- Projekt leží v `~/Desktop/projekty/triedny-fond/` (plocha sa zálohuje na iCloud).
- Prístup A (webová appka + online úložisko).

**Moje rozhodnutia (učiteľ ich môže zmeniť)**
- Presun zvyšku sa nerobí automaticky: appka navrhne sumu a učiteľ ju potvrdí alebo upraví.
- Žiaci sa ukladajú len **krstným menom** (v prípade rovnakých mien s priezviskovou skratkou), aby v cloude nebolo viac osobných údajov, než treba.
- Dôležité: online úložisko je mimo plochy, takže záloha iCloudu kryje len kód, **nie údaje**. Preto appka dostane **export** všetkých záznamov (tabuľka) a fotiek na stiahnutie.
- Appka vyžaduje internet. Offline režim sa nerobí (dá sa pridať neskôr).
- Presun medzi fondmi, zrušenie platby a úprava či zmazanie výdavku vyžadujú potvrdenie.

## 7. Ponechané na staviteľa

- Konkrétny technologický stack a hosting (predpoklad: statická webová appka ako PWA + Supabase pre databázu, prihlásenie a fotky; hosting zadarmo, napr. Cloudflare Pages alebo Netlify). Cieľ: nulová alebo minimálna cena a minimálna údržba.
- Vzhľad a rozloženie obrazoviek (mobil ako prvý, PC ako rozšírenie), pokiaľ zostane rýchle a prehľadné.
- Spôsob zmenšenia fotiek a formát exportu.
- Školský rok: či a ako zoznam žiakov na jeseň obnoviť (predvolene: archivácia, nič sa neničí).

## 8. Kritérium hotového

- Z telefónu zapíšem výdavok s fotkou dokladu a na PC ho hneď vidím.
- Založím zbierku, odkliknem platby a príjmy sa objavia vo fonde.
- Uzatvorím zbierku a presuniem zvyšok do Tr. fondu, zostatky oboch fondov sedia.
- Vidím výdavky na dieťa a z akých čísel vznikli.
- Viem stiahnuť export všetkých údajov.
