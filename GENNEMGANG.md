# Klarsyn v7, kodegennemgang 22. december 2026

## Trin 1 – bekræftede fund og rettelser

- [Høj] supabase/migrations/20261221235329_create_watchlist_and_price_alerts.sql – første migration tillod læsning og ændring på tværs af brugere indtil næste migration – fjernede de åbne politikker og starter med tilbagekaldt adgang. Den efterfølgende private migration giver ejeradgang. Allerede migrerede databaser ændres ikke af denne kildekoderettelse. Genafspil ikke den første migration på en eksisterende installation.
- [Høj] src/lib/auth.tsx og hooks.ts – profilfelter og porteføljekladder kunne overleve kontoskift, og en tidligere alarmkørsel kunne fortsætte efter afmontering – nulstil React-undertræet ved identitetsskift og stop løkken ved udskiftning.
- [Høj] src/lib/push.ts, auth.tsx og pages/Profile.tsx – browserabonnement kunne genbruges på tværs af konti, og fejl ved lokal afmelding forhindrede serveroprydning – kontrollér abonnementet mod den aktuelle ejer, udskift ukendt abonnement og forsøg begge former for afmelding uafhængigt. Afvent status før ændring. Hvis begge fejler, kan abonnementet stadig være aktivt. Udlogning gennemføres og advarslen logges.
- [Høj] src/lib/market.tsx – ukendt symbol i URL eller gemte rækker kunne udløse HTTP 400 for hele kursgruppen – filtrér ukendte og manuelle aktiver inden fælles opslag.
- [Høj] src/lib/hooks.ts og supabase/functions/check-alerts/index.ts – en enkelt forespørgsel kunne afkorte listen ved serverens rækkegrænse, og kun 100 ramte alarmer blev behandlet pr. symbol – hent flere sider med stabil sortering. Serveren bruger id som markør, også når rækker ændres undervejs.
- [Høj] check-alerts/index.ts – fejl i abonnementslæsning kunne forbruge alarmen uden et leveringsforsøg – læs før den betingede opdatering. Isolér fejlede kursgrupper og returnér en fejltæller. Fejl efter registreret udløsning kræver stadig en leveringskø.
- [Mellem] src/lib/hooks.ts og src/pages/Portfolio.tsx – ugyldige lokale lister kunne give runtime-fejl eller blive erstattet med tomme data – afvis beskadigede lister og vis eksisterende lagerfejl. Der foretages ingen automatisk reparation.
- [Mellem] src/lib/hooks.ts, market.tsx og supabase.ts – samtidige svar kunne overskrive nyere data, og et hængende Edge-kald kunne stoppe polling – brug forespørgselsnummer, højst ét aktivt historikopslag pr. effekt og 18 sekunders timeout på Edge-kald.
- [Mellem] src/lib/marketData.ts, market.tsx og pages/Crypto.tsx – CoinGecko-svaret kan mangle 24-timers ændring og referencepris – typerne accepterer null, og fravær håndteres særskilt fra nul.
- [Mellem] public/sw.js – en lukket fane kunne afbryde et klik på en besked – fokusér resultatet af navigationen eller åbn en ny fane.

### Afgrænsning

Statisk gennemgang af ejerpolitikkerne for watchlist_items, price_alerts og push_subscriptions viste både USING og WITH CHECK for ejeren efter hele migrationsrækken. Lokale porteføljer bruger kontoafhængige lagernøgler i samme browser og har ingen serverbaseret RLS-beskyttelse. Der er ikke kørt migrationer eller udrullet funktioner. En statisk kontrol af 142 direkte oversættelsesnøgler fandt ingen nøgler uden definition på tværs af ordbøgerne. Det beviser ikke fuld oversættelse på alle sprog.

Bevidst udeladt fra manuel læsning var package-lock.json og de fire store JSON-kataloger. Katalogerne indlæses af de almindelige tests. Alle øvrige projektfiler var tilgængelige. Der er lavet målrettet inspektion, ikke en fuld linjevis læsning af hele src/, især sider, komponenter, CSS, ordbøger, grafer og ordliste. Handlerne for market-research og market-quotes og de oprindelige tests er også gennemgået i uddrag. Se TEST-REPORT.md for kørsler.

## Trin 2 – regressioner

Se TEST-REPORT.md. Ved næste integrationstest bør to brugere og en anonym session testes mod en isoleret database, inklusive brugerbytte i samme browser. Test også afbrudt push, udløbne abonnementer og forsinkede svar i omvendt rækkefølge. En klient, der tidligere stolede på offentlig adgang efter kun første migration, vil nu blive afvist. Testdata i private lister skal have både id og ticker.

## Trin 3 – fem prioriterede forbedringer

1. Holdbar leveringskø med idempotente genforsøg og status pr. enhed. I dag kan et forbindelsesudfald efter triggered_at koste beskeden. Berører SQL, check-alerts, hooks.ts og sw.js.
2. Vis tidspunkt, datakilde, børsstatus og forsinkelse ved hver alarm. En gammel kurs og en aktiv overvågning kan ellers forveksles. Berører market.tsx, market-quotes, Alerts.tsx og ui.tsx.
3. Valgfri porteføljesynkronisering med ejerpolitikker, konfliktkontrol og eksport. En browserrydning kan i dag fjerne eneste kopi. Berører Portfolio.tsx, portfolio.ts, auth.tsx og SQL.
4. Adskil antal, kostpris, markedsværdi og valuta med tydelig manuel tilstand. Det gør afkast og vægte efterprøvelige. Berører Portfolio.tsx, portfolio.ts og kursfunktionen.
5. Indlæs kataloger og grafer efter behov og mål svartid på mobil. Produktionsbygningen har en stor samlet JavaScript-fil. Berører App.tsx, marketData.ts, portfolio.ts og Vite.
