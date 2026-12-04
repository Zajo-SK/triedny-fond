# Triedny fond Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jednopoužívateľská webová appka (PWA) na správu Tr. fondu a fondu Terénne dni: príjmy, výdavky s fotkou dokladu, zbierky s odklikávaním platieb, presun zvyšku, prehľad na dieťa.

**Architecture:** Statická React + TypeScript appka. Všetka peňažná logika je v čistých funkciách (`src/domain`) pokrytých testami. Dáta ide cez rozhranie `Repo` s dvoma implementáciami: `MemoryRepo` (testy) a `SupabaseRepo` (produkcia: Postgres, Auth, Storage). Zostatky sa vždy rátajú zo záznamov, nikdy sa neukladajú.

**Tech Stack:** Vite, React, TypeScript, Vitest + Testing Library, Supabase (Postgres + Auth + Storage), vite-plugin-pwa, Cloudflare Pages (hosting zadarmo).

**Spec:** `docs/navrh.md`

## Global Constraints

- Peniaze sa ukladajú ako celé centy (`integer`), mena euro. Žiadne desatinné čísla v dátach ani vo výpočtoch.
- Rozhranie je v slovenčine.
- Jeden používateľ (prihlásenie e-mail + heslo), žiadna registrácia z appky; prístup k dátam len pre prihláseného používateľa (RLS).
- Dva fondy od začiatku: `Tr. fond` a `Terénne dni`.
- V databáze sú žiaci len ako krstné meno (voliteľne s iniciálou priezviska v tom istom poli).
- Zostatok fondu = príjmy − výdavky (vrátane presunov). Počíta sa, neukladá.
- Každý žiak platí plnú sumu zbierky; žiadne čiastočné platby.
- Presun zvyšku: navrhnutá suma sa dá upraviť, potvrdzuje sa; presun, zrušenie platby a zmazanie výdavku vyžadujú potvrdenie.
- Fotky sa pred uložením zmenšia (dlhšia strana max 1600 px, JPEG).
- Appka vyžaduje internet; export všetkých údajov (CSV + fotky) na stiahnutie.
- Mobil ako prvé; nainštalovateľná ako PWA.

## Review Focus

- Nulový počet zúčastnených detí: prehľad na dieťa nesmie dať `NaN`/delenie nulou, zobrazí „–".
- Suma zadaná ako `7,50`, `7.5`, `7,5 €`: musí sa prečítať ako 750 centov; nezmysel (`abc`, záporné, `0`) sa odmietne.
- Dvojklik / rýchle opakované odkliknutie žiaka: vznikne najviac jedna platba (unikátnosť v DB).
- Zbierka s výdavkami vyššími než vyzbieraná suma: zvyšok je záporný, presun sa neponúkne.
- Presun do toho istého fondu a opakovaný presun po uzatvorení: odmietnuté.
- Odznačenie platby v uzatvorenej zbierke: zablokované.
- Archivovaný žiak, ktorý už zaplatil: ostáva v súčtoch zbierky a v histórii.
- Zlyhanie nahrania fotky: výdavok sa nestratí, fotku možno pridať znova.
- Zmazanie výdavku zmaže aj jeho fotky z úložiska.

---

## File Structure

```
package.json, vite.config.ts, tsconfig.json, index.html
supabase/migrations/0001_init.sql        schéma + RLS + úložisko
src/domain/money.ts                      parse/format centov
src/domain/types.ts                      typy záznamov
src/domain/ledger.ts                     zostatky, súčty zbierky, zvyšok, na dieťa
src/data/repo.ts                         rozhranie Repo
src/data/memoryRepo.ts                   implementácia pre testy
src/data/supabaseRepo.ts                 implementácia pre Supabase
src/data/image.ts                        zmenšenie fotky
src/data/exporter.ts                     CSV + ZIP export
src/app/*.tsx                            obrazovky (Login, Students, Collections, CollectionDetail, Expenses, Ledger, Overview, Settings)
src/main.tsx, src/app/App.tsx            vstup a navigácia
tests/**                                 Vitest testy
```

---

### Task 1: Scaffold a peňažné pomôcky

**Files:**
- Create: celý scaffold (`npm create vite` React-TS), `vitest` + `@testing-library/react` + `jsdom` nastavenie
- Create: `src/domain/money.ts`
- Test: `tests/domain/money.test.ts`

**Interfaces:**
- Produces:
  - `parseEuroInput(input: string): number | null` — vráti centy alebo `null` pre neplatný/nulový/záporný vstup.
  - `formatEur(cents: number): string` — slovenský formát, napr. `750` → `7,50 €` (nezlomiteľná medzera pred `€`).

- [ ] **Step 1: Write failing tests**

```ts
test.each([["7,50",750],["7.5",750],["7,5 €",750],[" 12 ",1200],["0,05",5]])(
  "parseEuroInput(%s)=%d", (i, c) => expect(parseEuroInput(i)).toBe(c));
test.each(["", "abc", "0", "-3", "1,234"])("parseEuroInput(%s)=null", i =>
  expect(parseEuroInput(i)).toBeNull());
test("formatEur", () => { expect(formatEur(750)).toBe("7,50 €"); expect(formatEur(-50)).toBe("-0,50 €"); });
```

- [ ] **Step 2: Run** `npx vitest run tests/domain/money.test.ts` — Expected: FAIL (modul neexistuje).
- [ ] **Step 3: Scaffold projektu** (Vite React-TS, Vitest s `jsdom`, `git init`, `.gitignore` s `.env*`, `node_modules`) a implementovať `parseEuroInput` a `formatEur` v `src/domain/money.ts`; parsovanie ide cez reťazec (bez `parseFloat` násobenia), max 2 desatinné miesta.
- [ ] **Step 4: Run** `npx vitest run` — Expected: PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -m "chore: scaffold + money utils"`

---

### Task 2: Doménová logika (zostatky, zbierky, zvyšok)

**Files:**
- Create: `src/domain/types.ts`, `src/domain/ledger.ts`
- Test: `tests/domain/ledger.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  - `type Tx = { id: string; fundId: string; kind: 'income'|'expense'; cents: number; date: string /*YYYY-MM-DD*/; description: string; studentId: string|null; collectionId: string|null; source: 'payment'|'manual'|'transfer'; transferId: string|null }`
  - `type Student = { id: string; name: string; archived: boolean }`
  - `type Collection = { id: string; name: string; centsPerChild: number; fundId: string; closedAt: string|null; studentIds: string[] }`
- Produces (`ledger.ts`):
  - `fundBalance(txs: Tx[], fundId: string): number`
  - `collectionSummary(c: Collection, txs: Tx[]): { collected: number; expected: number; paidIds: string[]; missingIds: string[]; spent: number; surplus: number }` — `spent` = výdavky zbierky so `source !== 'transfer'`; `surplus = collected − spent`.
  - `perChild(totalCents: number, count: number): number | null` — zaokrúhlené na centy; `null` pri `count <= 0`.
  - `fundExpensePerChild(txs: Tx[], fundId: string, students: Student[]): number | null` — výdavky bez presunov ÷ aktívni žiaci.
  - `collectionExpensePerChild(c: Collection, txs: Tx[]): number | null` — `spent` ÷ `c.studentIds.length`.

- [ ] **Step 1: Write failing tests** — príklad zo spec: zbierka 750 c/dieťa, 20 detí, všetci zaplatili, výdavok 700 × 20 = 14000 → `collected 15000`, `spent 14000`, `surplus 1000`; `perChild(14000, 20) === 700`; `perChild(100, 0) === null`; `fundBalance` zahŕňa presun (výdavok v zdrojovom a príjem v cieľovom fonde); archivovaný žiak, ktorý zaplatil, ostáva v `paidIds`; polovica triedy → `expected` = 10 × 750.
- [ ] **Step 2: Run** `npx vitest run tests/domain/ledger.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** funkcie podľa signatúr (len sčítanie a filtrovanie, žiadne zdieľaný stav).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: ledger domain logic"`

---

### Task 3: Rozhranie Repo + MemoryRepo (pravidlá appky)

**Files:**
- Create: `src/data/repo.ts`, `src/data/memoryRepo.ts`
- Test: `tests/data/repo.contract.test.ts` (kontraktové testy spustiteľné nad ľubovoľnou implementáciou)

**Interfaces:**
- Consumes: typy a funkcie z Task 2.
- Produces (`repo.ts`) — `interface Repo`:
  - `listFunds(): Promise<{id:string;name:string}[]>`
  - `listStudents(): Promise<Student[]>`, `addStudent(name): Promise<Student>`, `renameStudent(id, name)`, `setStudentArchived(id, archived)`
  - `listCollections(): Promise<Collection[]>`, `createCollection(i:{name;centsPerChild;fundId;studentIds}): Promise<Collection>`
  - `listTx(): Promise<Tx[]>`
  - `setPayment(collectionId, studentId, paid: boolean, date: string): Promise<void>` — idempotentné; `paid=false` v uzatvorenej zbierke hodí `Error('collection-closed')`.
  - `addExpense(i:{fundId;cents;date;description;collectionId:string|null}): Promise<Tx>`, `updateExpense`, `deleteExpense(id)` (zmaže aj doklady)
  - `addIncome(i:{fundId;cents;date;description;studentId:string|null}): Promise<Tx>`
  - `closeCollection(collectionId, i:{toFundId:string; cents:number; date:string}): Promise<void>` — uzatvorí zbierku a vytvorí dvojicu presunu (rovnaké `transferId`); chyby: `'same-fund'`, `'already-closed'`, `'invalid-amount'` (cents ≤ 0 alebo > surplus). Pri nulovom/zápornom zvyšku sa dá zbierka uzatvoriť aj bez presunu: `closeCollection(id, null)`.
  - `addReceipt(txId, file: Blob): Promise<void>`, `listReceipts(txId): Promise<{id:string;url:string}[]>`, `deleteReceipt(id)`

- [ ] **Step 1: Write failing contract tests** `runRepoContract(makeRepo)` pokrývajúce: `setPayment` dvakrát za sebou vytvorí 1 príjem; odznačenie ho zruší; odznačenie v uzatvorenej zbierke hodí `collection-closed`; `closeCollection` s `toFundId === collection.fundId` hodí `same-fund`; cents > surplus hodí `invalid-amount`; druhé uzatvorenie hodí `already-closed`; po presune sedia zostatky oboch fondov; `deleteExpense` zmaže aj jeho doklady; archivovaný žiak nezmizne zo súčtov.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `MemoryRepo` (mapy v pamäti, ID cez `crypto.randomUUID()`) a spustiť kontrakt nad ňou.
- [ ] **Step 4: Run** `npx vitest run tests/data` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: Repo interface + MemoryRepo"`

---

### Task 4: Supabase schéma a SupabaseRepo

**Files:**
- Create: `supabase/migrations/0001_init.sql`, `src/data/supabaseRepo.ts`, `src/data/supabaseClient.ts`, `.env.example`
- Test: `tests/data/supabaseRepo.test.ts` (spúšťa kontrakt z Task 3; preskočené, ak chýba `SUPABASE_TEST_URL`)

**Interfaces:**
- Consumes: `Repo` z Task 3, `runRepoContract`.
- Produces: `createSupabaseRepo(client: SupabaseClient): Repo`; `supabaseClient.ts` číta `VITE_SUPABASE_URL` a `VITE_SUPABASE_ANON_KEY`.

Schéma: `funds`, `students`, `collections`, `collection_students`, `transactions`, `receipts`. Sumy `integer` s `check (cents > 0)`; `unique (collection_id, student_id) where source = 'payment'` (chráni pred dvojklikom); `transactions.source in ('payment','manual','transfer')`. RLS zapnuté na všetkom: prístup len pre `auth.uid()` prihláseného vlastníka (uložené ako konštanta v politike alebo tabuľke `owner`). Súkromný bucket `receipts` s políciou len pre vlastníka. Seed vloží dva fondy. Presun a uzatvorenie sa robia v jednej SQL funkcii (`close_collection`), aby bola operácia atomická.

- [ ] **Step 1: Write migration + failing test** (kontrakt nad `createSupabaseRepo` proti lokálnej inštancii `supabase start`).
- [ ] **Step 2: Run** `SUPABASE_TEST_URL=... npx vitest run tests/data/supabaseRepo.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `createSupabaseRepo`; `close_collection` ako RPC; doklady cez Storage so `signedUrl`.
- [ ] **Step 4: Run** — Expected: kontrakt PASS; ručne overiť v Supabase, že anonymný klient (bez prihlásenia) nevidí žiadne riadky.
- [ ] **Step 5: Commit** `git commit -am "feat: supabase schema + repo"`

---

### Task 5: Prihlásenie a kostra aplikácie

**Files:**
- Create: `src/app/App.tsx`, `src/app/Login.tsx`, `src/app/RepoContext.tsx`
- Modify: `src/main.tsx`
- Test: `tests/app/auth.test.tsx`

**Interfaces:**
- Produces: `useRepo(): Repo` (hook cez kontext); `<App repo={Repo} auth={AuthPort} />` kde `AuthPort = { session(): Promise<boolean>; signIn(email,pw): Promise<void>; signOut(): Promise<void> }`; spodná navigácia (Zbierky, Výdavky, Fondy, Prehľad, Žiaci).

- [ ] **Step 1: Write failing tests** — bez session sa zobrazí prihlasovací formulár a nič iné; po úspešnom `signIn` sa zobrazí navigácia; chybné heslo zobrazí „Nesprávny e-mail alebo heslo".
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** s `AuthPort` implementovaným cez Supabase Auth v `main.tsx`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: login + app shell"`

---

### Task 6: Žiaci

**Files:**
- Create: `src/app/Students.tsx`
- Test: `tests/app/students.test.tsx`

**Interfaces:**
- Consumes: `useRepo`, `Student`.
- Produces: `<Students />` (zoznam aktívnych + sekcia „Archív", pridanie, premenovanie, archivácia/obnovenie).

- [ ] **Step 1: Write failing tests** — pridanie „Anka" ju zobrazí; prázdne meno sa odmietne; archivovaný žiak zmizne zo zoznamu a objaví sa v „Archív".
- [ ] **Step 2–4: Run → Implement → Run** (`npx vitest run tests/app/students.test.tsx`); PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: students screen"`

---

### Task 7: Zbierky a odklikávanie

**Files:**
- Create: `src/app/Collections.tsx`, `src/app/CollectionDetail.tsx`
- Test: `tests/app/collections.test.tsx`

**Interfaces:**
- Consumes: `Repo.createCollection/setPayment/listTx`, `collectionSummary`, `parseEuroInput`, `formatEur`.
- Produces: `<Collections />` (zoznam otvorených/uzatvorených + formulár: názov, suma `7,50`, fond, výber žiakov — predvolene všetci aktívni); `<CollectionDetail id />` (zoznam žiakov s veľkými odklikávacími riadkami, hlavička „Vyzbieralo sa 112,50 € z 150 €, chýba 5").

- [ ] **Step 1: Write failing tests** — formulár s `7,5` vytvorí zbierku 750 c; neplatná suma ukáže chybu; odkliknutie žiaka zavolá `setPayment(.., true)` a hlavička sa prepočíta; odznačenie pýta potvrdenie; v uzatvorenej zbierke sú odklikávače zablokované.
- [ ] **Step 2–4: Run → Implement → Run**; PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: collections + payment ticking"`

---

### Task 8: Výdavky s fotkou dokladu

**Files:**
- Create: `src/data/image.ts`, `src/app/Expenses.tsx`
- Test: `tests/data/image.test.ts`, `tests/app/expenses.test.tsx`

**Interfaces:**
- Consumes: `Repo.addExpense/addReceipt/listReceipts/deleteReceipt/deleteExpense`.
- Produces: `resizeImage(file: Blob, maxSide?: number /*1600*/): Promise<Blob>` (JPEG, zachová pomer strán, menšie obrázky nezväčšuje); `<Expenses />` (formulár: suma, dátum (dnes), popis, fond, voliteľná zbierka, `<input type="file" accept="image/*" capture>`; zoznam výdavkov s miniatúrami; zmazanie s potvrdením).

- [ ] **Step 1: Write failing tests** — `resizeImage` 4000×3000 → 1600×1200; 800×600 ostane 800×600; výdavok sa uloží aj keď `addReceipt` zlyhá (chyba „Doklad sa nenahral, skúsiť znova" a tlačidlo na opakovanie); zmazanie výdavku pýta potvrdenie.
- [ ] **Step 2–4: Run → Implement → Run**; PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: expenses with receipt photos"`

---

### Task 9: Bežné príjmy a prehľad fondu

**Files:**
- Create: `src/app/Ledger.tsx`
- Test: `tests/app/ledger.test.tsx`

**Interfaces:**
- Consumes: `fundBalance`, `Repo.listTx/addIncome`.
- Produces: `<Ledger />` — pre každý fond zostatok a zoznam pohybov (najnovšie hore), filter podľa fondu, zbierky a obdobia; formulár „Pridať príjem" (suma, dátum, od koho: žiak alebo voľný text, fond); presuny sú označené „Presun zo zbierky X".

- [ ] **Step 1: Write failing tests** — zostatok po príjme 200 € a výdavku 50 € je `150,00 €`; filter podľa zbierky zobrazí len jej pohyby; presun je viditeľný v oboch fondoch.
- [ ] **Step 2–4: Run → Implement → Run**; PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: ledger view + manual income"`

---

### Task 10: Uzatvorenie zbierky a presun zvyšku

**Files:**
- Modify: `src/app/CollectionDetail.tsx`
- Create: `src/app/CloseCollectionDialog.tsx`
- Test: `tests/app/closeCollection.test.tsx`

**Interfaces:**
- Consumes: `collectionSummary(...).surplus`, `Repo.closeCollection`.
- Produces: `<CloseCollectionDialog collection summary onDone />` — predvyplní zvyšok (`10,00 €` v príklade zo spec), cieľový fond predvolene Tr. fond, sumu možno upraviť, potvrdenie. Pri `surplus <= 0` ponúka len „Uzatvoriť bez presunu".

- [ ] **Step 1: Write failing tests** — v príklade (7,50 vybrané, 7 minuté, 20 detí) dialóg ukáže `10,00 €` a po potvrdení sa zavolá `closeCollection(id, {toFundId: trFond, cents: 1000, ...})`; úprava sumy na `5` zavolá s 500; suma vyššia než zvyšok sa neodošle; cieľový fond rovnaký ako zdrojový sa nedá vybrať; pri zápornom zvyšku nie je tlačidlo presunu.
- [ ] **Step 2–4: Run → Implement → Run**; PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: close collection + surplus transfer"`

---

### Task 11: Prehľad na dieťa a export

**Files:**
- Create: `src/app/Overview.tsx`, `src/data/exporter.ts`, `src/app/Settings.tsx`
- Test: `tests/app/overview.test.tsx`, `tests/data/exporter.test.ts`

**Interfaces:**
- Consumes: `fundExpensePerChild`, `collectionExpensePerChild`, `fundBalance`, `Repo.*`.
- Produces: `<Overview />` — za každý fond: zostatok, výdavky celkom, na dieťa (s vysvetlením „X € ÷ N detí"), za každú zbierku to isté; pri `null` zobrazí „–". `buildCsv(txs: Tx[], students: Student[], funds): string` (UTF-8 s BOM, oddeľovač `;`, sumy v eurách `7,50`); `exportAll(repo): Promise<Blob>` (ZIP: `pohyby.csv`, `ziaci.csv`, priečinok `doklady/`); `<Settings />` s tlačidlom „Stiahnuť všetky údaje" a odhlásením.

- [ ] **Step 1: Write failing tests** — príklad zo spec ukáže „7,00 € na dieťa (140,00 € ÷ 20 detí)"; zbierka bez účastníkov ukáže „–"; `buildCsv` obsahuje hlavičku a riadok `2026-12-04;Tr. fond;príjem;7,50;Anka;...`; CSV prežije bodkočiarku v popise (úvodzovky).
- [ ] **Step 2–4: Run → Implement → Run**; PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: overview + export"`

---

### Task 12: PWA, nasadenie a akceptačná skúška

**Files:**
- Modify: `vite.config.ts` (vite-plugin-pwa: názov „Triedny fond", ikony, `display: standalone`, `lang: sk`)
- Create: `README.md` (postup nasadenia a nastavenia Supabase, vrátane vytvorenia jediného používateľa a vypnutia verejnej registrácie)

- [ ] **Step 1:** `npm run build` a `npx vitest run` — Expected: build prejde, všetky testy PASS.
- [ ] **Step 2:** Nasadiť na Cloudflare Pages, premenné prostredia `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`; v Supabase vypnúť „Allow new users to sign up".
- [ ] **Step 3: Akceptačná skúška podľa kritéria hotového zo spec** (ručne, na telefóne aj PC): (a) výdavok s fotkou z telefónu je hneď vidieť na PC; (b) zbierka → odkliknutie platieb → príjmy vo fonde; (c) uzatvorenie a presun zvyšku, zostatky oboch fondov sedia; (d) výdavky na dieťa a z akých čísel vznikli; (e) export sa stiahne a obsahuje doklady; (f) po pridaní appky na plochu telefónu sa otvorí ako samostatná appka; (g) bez prihlásenia sa nedá vidieť nič.
- [ ] **Step 4: Commit** `git commit -am "chore: PWA config, README, deploy notes"`

---

## Self-review

- **Pokrytie spec:** fondy (T2, T4), žiaci (T6), zbierky a odklikávanie (T7), výdavky s fotkou (T8), bežné príjmy a pohyby (T9), uzatvorenie a presun (T10), prehľad na dieťa a export (T11), PWA/prihlásenie/bezpečnosť (T4, T5, T12). Offline sa nerobí (podľa spec).
- **Konzistencia typov:** `Tx`, `Student`, `Collection`, `Repo` a názvy funkcií sú definované v T2/T3 a v ďalších úlohách sa používajú rovnako.
- **Review Focus:** každý riadok má test — nulový počet detí (T2, T11), parsovanie súm (T1), dvojklik (T3, T4), záporný zvyšok (T10), rovnaký fond/opakovaný presun (T3, T10), uzatvorená zbierka (T3, T7), archivovaný žiak (T2, T3), zlyhanie fotky (T8), zmazanie dokladov (T3, T8).
