# Triedny fond

Jednopoužívateľská webová appka (PWA) na správu Tr. fondu a fondu Terénne dni: príjmy, výdavky s fotkou dokladu, zbierky s odklikávaním platieb, presun zvyšku a prehľad na dieťa. Návrh: `docs/navrh.md`, plán: `docs/superpowers/plans/`.

## Spustenie lokálne

```bash
npm install
cp .env.example .env   # doplň URL a publishable kľúč zo Supabase (Project Settings → API Keys)
npm run dev            # vývoj
npm test               # testy
npm run build          # produkčný build do dist/
```

## Supabase (jednorazové nastavenie)

1. Vytvor projekt, v SQL Editore spusti postupne `supabase/migrations/0001_init.sql` a `supabase/migrations/0002_collection_edit.sql` (úprava a mazanie zbierky, čas vzniku zbierky).
2. Authentication → Sign In / Providers → **vypni „Allow new users to sign up"**.
3. Authentication → Users → **Add user → Create new user** (tvoj e-mail a heslo, „Auto Confirm User"). Je to jediný účet, ktorý sa vie prihlásiť.
4. Voliteľná kontrola databázovej logiky: obsah `supabase/tests/db_logic.sql` spusti v SQL Editore. Chyba `TEST-OK` znamená, že všetko prešlo (test sa na konci sám vráti späť a nezanechá žiadne údaje).

## Nasadenie

Appka beží na GitHub Pages: https://zajo-sk.github.io/triedny-fond/ . Každý push do `main` spustí workflow `.github/workflows/deploy.yml` (testy, build, nasadenie). Premenné `VITE_SUPABASE_URL` a `VITE_SUPABASE_ANON_KEY` sú v repozitári nastavené ako Actions variables (publishable kľúč je verejný, dáta chráni prihlásenie a RLS). Na telefóne otvor adresu a „Pridať na plochu".

## Záloha

Údaje sú v Supabase, nie na ploche. V appke: Nastavenia → **Stiahnuť všetky údaje** (ZIP s tabuľkami a fotkami dokladov). Rob to občas.

## Testy proti reálnemu Supabase (voliteľné, DESTRUKTÍVNE)

`tests/data/supabaseRepo.test.ts` vymaže žiakov, zbierky a pohyby. Spúšťaj len na testovacom projekte: nastav `SUPABASE_TEST_URL`, `SUPABASE_TEST_KEY`, `SUPABASE_TEST_EMAIL`, `SUPABASE_TEST_PASSWORD` a `SUPABASE_TEST_WIPE_OK=yes`.
