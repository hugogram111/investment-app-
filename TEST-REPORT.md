# V8 · første testversion

18 tests bestod, inklusive simuleret genforsøg og valutaberegning. Chromium bestod value.cjs, v7.cjs og browser-smoke.cjs med 180 visninger. TypeScript og build bestod. ESLint gav 10 advarsler og ingen fejl. Hovedfilen er 1156 kB mod tidligere 1228 kB. USD/DKK og EUR/DKK svarede via den lokale server. Ingen live Supabase, SQL, kontosynkronisering eller fysisk push blev afprøvet. Nedenstående resultater er fra v7.

# Kontrol efter rettelser

16 af 16 tests bestod med npm test. Herunder to nye tests, sw.test.mjs og background.test.mjs. De simulerer browserens notifikations-API og serverens datakilder, inklusive 105 rækker og en fejl ved opslag af abonnement. De verificerer ikke PostgREST-filtre, RLS eller levering til en fysisk enhed.

TypeScript og Vite-build bestod. ESLint gav 0 fejl og 10 Fast Refresh-advarsler. Vite advarede om en stor JavaScript-fil.

Chromium bestod account-regression.cjs, v7.cjs, navigation.cjs, browser-smoke.cjs og browser-mock.cjs. Sidstnævnte overskred 7,5 sekunder under parallel kørsel og bestod separat med uændret timeout. De 180 kontroller af sidebredde gav ingen fejl. Den nye account-regression.cjs tester gæstedata og isolering af ukendte symboler.

Ikke genkørt i denne gennemgang var markets.cjs, portfolio.cjs og real.cjs med eksterne kilder. Der er ikke kørt Deno, en rigtig Supabase-database, login via e-mail eller ægte push. Den gamle rapport herunder gælder den oprindelige version.

---

# Klarsyn v7 · 22. december 2026

- TypeScript og Vite-build bestod. Vite advarer om størrelsen af JavaScript-filen. ESLint fandt ingen fejl og 10 advarsler om React Fast Refresh.
- 14 tests bestod med npm test. De dækker blandt andet grænser, valuta, tid, dubletter, ISIN, manuelle Nordnet-fonde og CoinGecko-id.
- Chromium bestod browser-smoke, browser-mock, navigation og v7. De 180 kontroller af sidebredde dækker ni sprog, to skærmstørrelser og ti sider. De er ikke en sproglig kvalitetskontrol.
- Kør node tests/v7.cjs med Vite på 127.0.0.1 port 5173 og BROWSER_EXECUTABLE sat til Chromium. Testen bruger kontrollerede svar til prisalarm, oversættelseslinks, manuel position, genindlæsning og ISIN.
- Separate serveropslag gav rigtige DKK-kurser fra CoinGecko for BTC og ETH og kurser fra Yahoo Finance for blandt andre SPVIGAKL.CO, DKIGI.CO, VWCE.DE, EUNL.DE og XDWD.DE. Dækningen af alle aktiver er ikke kontrolleret. Ingen garanti for kontinuerlig levering.
- Selve Google-oversættelsen, Windows-startfilen, baggrundspush, databaseskift og drift på GitHub eller Supabase er ikke testet i deres hostingmiljøer.
