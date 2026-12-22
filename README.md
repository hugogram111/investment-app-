# Klarsyn v8 · første testversion

Åbn Min portefølje, tilføj et aktiv og vælg Beregn ud fra antal. Angiv antal og gennemsnitlig købspris i noteringens valuta. DKK, USD og EUR understøttes. Beløbet i kroner bruges som reserve ved manglende kurs, antal eller valutakurs. Uden reserve tæller en position uden data som nul. Den seneste tilgængelige pris kan være forsinket. Kursafkastet er i aktivets egen valuta og ser bort fra valutagevinst, gebyrer, udbytte og skat.

Ved login kan begge lister gemmes eller hentes samlet. Overførslen er manuel. Hent erstatter lokale lister efter bekræftelse. Gem en separat kopi af lokale ændringer før du henter en anden version. Samtidige ændringer flettes ikke.

## Serveropgradering fra rettet v7

Anvend kun manglende migrationer i rækkefølge. V8 kræver 20261222210000_portfolios_delivery.sql. Udgiv derefter market-quotes og check-alerts sammen med den nye klient. Brug separat testmiljø, og kontrollér ejeradgang med to konti før drift. Se afsnittet om push nedenfor. Med planlagt kørsel genprøves midlertidigt fejlede serverleveringer op til fire gange inden for 30 minutter. Afmeldte enheder og slettede alarmer fjerner tilhørende jobs. Køen dækker ikke nedbrud mellem udløsning og lagring af en fejl eller alarmer, som browseren udløser først. Kontrollér failures i schedulerens svar. Nye felter bruger dansk og engelsk.


Se START-HER.txt for Windows. Gæstedata genbruges på samme browserprofil, vært og port. En separat offlinevisning deler ikke lager med serveren.

## Test i GitHub Codespaces

Vælg **Code → Codespaces → Create codespace on main**. Vent på installationen. Åbn **Ports → 5173** i browseren, hvis visningen ikke åbner automatisk. Behold porten privat. Stop dit codespace efter brug.

## Lokal udvikling

Start med START-HER.txt. Brug npm ci og npm run dev til lokal brug. npm run build og npm run preview afprøver produktionsbygningen lokalt. Den lokale Vite-server håndterer API-kald. Browseren kan starte uden en .env-fil.

## Nyt i v7

- Brug Min portefølje til at søge på navn, ticker eller ISIN. Hver af de 19 udvalgte europæiske noteringer har handelsvaluta og ISIN. Flere børser kan handle samme andelsklasse under forskellige symboler. Der er ikke indsat anslåede omkostninger. Kataloget er et udvalg, uden rangering.
- Alle seks Nordnet-poster har is_manual sat til true. Deres interne koder er lokale identifikatorer. Ret DKK-beløbet direkte i listen. Egne navne og beløb gemmes i den valgte portefølje i browseren. Disse poster sendes ikke til markedstjenester. De kan ikke udløse automatiske alarmer.
- Kryptosøgningen bruger en lokal liste med 250 CoinGecko-id’er hentet 22. december 2026. Kurserne hentes efter behov via /coins/markets i DKK. Den delte cache varer 60 sekunder. Prisopslag følger id og kan også hente mønter, som forlader top 250. Nye valutaer skal tilføjes i kataloget. De oprindelige seks USD-grafer står separat. Se https://docs.coingecko.com/reference/coins-markets og https://www.coingecko.com/. En valgfri Demo-nøgle kan sættes i COINGECKO_DEMO_KEY på serveren.
- Oversæt på et nyhedskort åbner Google Translate i en ny fane på det valgte sprog. Vælg artiklen eller overskrift og resumé. Det valgte link eller tekst sendes til Google ved åbning. Betalingsmure og udgiverens adgangsbegrænsninger kan forhindre artikeloversættelse.
- Før brug med Supabase, anvend manglende migrationer inkl. 20261222190000_target_prices.sql. Udgiv de opdaterede funktioner. Den lokale gæsteversion kræver ingen database.

## Data

- Autentiske kurser og historik fra Yahoo Finance, samt konsensus fra Nasdaq for amerikanske symboler med dækning. Ingen simulerede kurser, mål eller vurderinger. Manglende værdier vises med en tankestreg eller en forklaring. Tallene kan være forsinkede. Seneste handel kan ligge på en tidligere handelsdag.
- Frontenden kontrollerer aktive kurser hvert 15. sekund, mens fanen er synlig, og henter analytikertal hvert minut. Kurscache er 14 sekunder og konsensuscache 55 sekunder. Historiske søjler caches op til fem minutter. En separat test simulerer nye værdier. Kilderne har ingen garanteret opdateringsfrekvens.
- Hentetid for Nasdaq er tidspunktet for opslaget, ikke datoen for en analytikers revision. Mål beskriver konsensusspændet. Stiplede linjer er visuelle forbindelser. Farvede kort viser forskellen fra sidste kendte kurs. Priser fra forskellige valutaer kombineres aldrig. Markedsværdi og de tidligere fiktive firmaoplysninger vises ikke længere.
- Kataloget har 5.874 noteringer. Det er et øjebliksbillede fra 22. december 2026 baseret på https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt og https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt samt udvalgte internationale selskaber. Det er ikke en komplet global liste. Nogle klasser eller specialpapirer kan mangle eller være klassificeret anderledes. Søgning accepterer navn, symbol eller kommaseparerede termer. Udvid kataloget i supabase/functions/_shared/listings.json.
- ASML.AS er Amsterdam og ASML er USA. NOVO-B.CO er København, NVO er den amerikanske ADR. Lokale v2-data migreres ved første læsning. På en eksisterende database anvendes kun manglende migrationer i rækkefølge.
- Watchlisten i gæstetilstand er knyttet til browser og webadresse. Brugerfladen understøtter ni sprog, med portugisisk tilføjet. Kildetekster bevarer originalsproget.
- Nyheder kontrolleres hvert minut i synlige faner. Uden en servernøgle bruges CNBC og Google News til markedet, Yahoo Finance og for udvalgte amerikanske symboler Nasdaq til selskabsnyheder. FINNHUB_API_KEY er valgfri på serveren. RSS-artikler vises med kildelink og dato i op til syv dage (180 dage for almindelige fonde). Kategorier tildeles automatisk ud fra overskrifter og kan være upræcise. Ved afbrudt forbindelse vises ingen eksempelartikler.
- Dagsgrafen henter minutpunkter og kontrolleres hvert 15. sekund. Fem dage bruger femminuttersintervaller. En og tre måneder viser timepunkter. Seks måneder og et år viser dagspunkter. Kursgrafen viser de tilgængelige punkter med samme afstand, så nætter og weekender springes over. Brug mus, touch eller piletaster. Tider følger enhedens tidszone. Ingen før- eller eftermarkedskurser.
- Dagens ændring sammenlignes med forrige lukkekurs. Længere perioder sammenlignes med første punkt. Den blå baggrund følger en måneds NVIDIA-historik med en animeret lyseffekt.
- Kryptooversigten viser BTC, ETH, SOL, XRP, DOGE og ADA i USD og forespørger hvert 30. sekund. Procenten er fra udbyderens forrige lukkekurs. Vælg et kort for at skifte graf.

## Hosting

En ren statisk upload af dist har ingen API-server. Til hosted brug kan du vælge Supabase. Deploy market-quotes og market-research inklusive alle JSON-filer i _shared, sæt VITE_USE_EDGE=true, angiv VITE_SUPABASE_URL og VITE_SUPABASE_ANON_KEY og genbyg. Alternativt kan en separat server implementere de to /api-ruter med de medfølgende handler-filer. Brug ikke Vites udviklingsserver som offentlig produktionsserver.

Før offentlig lancering skal du afklare datarettigheder, vilkår, belastning og kvoter. Offentligt tilgængelige endpoints kan ændre sig eller blokere kald. Tilføj ratebegrænsning og overvågning på hostinglaget. Der er ikke bestilt et abonnement eller foretaget offentlig deployment.

## Tilslut Supabase (valgfrit)

1. Brug dit eget Supabase-projekt. Kopiér `.env.example` til `.env.local`; sæt projektets URL og offentlige/publishable browsernøgle i de eksisterende Vite-variabler. Brug **aldrig** service role eller private API-nøgler i VITE-variabler.
2. Anvend **alle** migrationer i rækkefølge. De nye migrationer skal være gennemført før offentlig åbning eller aktivering af login. Første migration er den originale fælles demo; anden lukker offentlig adgang og tilføjer brugerafgrænsede politikker. Gamle, fælles demoposter får ikke automatisk en ejer og kan ikke læses af brugere. De slettes ikke. Tildel kun historiske poster efter en verificeret ejerskabsbeslutning.
3. Konfigurér Auth's Site URL og tilladte redirect-URL'er til dit faktiske udviklings- og produktionsdomæne. Appen benytter e-mailbaseret magic-link-login. Maillevering, SMTP, bekræftelse og RLS skal integrationstestes i dit projekt. Ingen konto eller eksternt projekt er oprettet fra denne kodeleverance.
4. Sign-in er valgfrit. Login viser kontodata; udlogning viser den uafhængige gæsteliste. Ingen bruger kan tilsigtet læse en anden brugers rækker.

## Prisalarmer

En prisalarm udløses én gang pr. grænse. Fast kurs bruger den første nye kurs på eller forbi den valgte grænse i samme valuta. Procenter er relative til forrige lukning for værdipapirer og den seneste 24-timers periode for CoinGecko. Browseren tjekker i en synlig fane. Bevægelser mellem opslag kan gå tabt. Kurser, der er ældre end 30 minutter eller ældre end alarmens oprettelse, må ikke udløse den. Der er ikke garanti for øjeblikkelig levering; markedets lukketid, datakvalitet, browser og netværk spiller ind. Ved brug af demo vises ventestatus.

Browserbeskeder kræver tilladelse. Når appen er lukket, kræves den valgfrie serverløsning:

1. Deploy `check-alerts` samt `market-quotes`, og anvend push-migrationen.
2. Sæt server-secrets `ENABLE_BACKGROUND_ALERTS=true`, `ALERT_CHECK_SECRET` (en lang, tilfældig hemmelighed), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (gyldig kontakt-URI). Supabase stiller projektets URL og service role til rådighed i edge-funktionen.
3. Sæt kun den offentlige VAPID-nøgle i frontendens `VITE_VAPID_PUBLIC_KEY`. HTTPS kræves i produktion.
4. Konfigurér en betroet server-scheduler til regelmæssigt at kalde `POST /functions/v1/check-alerts` med headeren `x-alert-secret`. Opbevar schedulerens hemmelighed i en sikker secret store; indbyg den ikke i kildekode. Start evt. hvert minut, i overensstemmelse med leverandørens kvoter. Funktionens egen hemmelighed beskytter endpoint; kun en aktiveret konto med push-abonnement får push-beskeder.
5. Log ind, åbn Profil og aktivér push på den pågældende enhed. Verificér tilladelse, login, planlægning, levering og fjernelse af abonnement ved udlogning. Service worker bruges kun til notifikationer; kontoindhold caches ikke. Backend gemmer første opnåede alarm atomisk; det forhindrer dobbeltudløsning. Ved mange brugere skal rate limits, batchstørrelser, push-leveringsfejl og retry-politik udvides.

Serveren og VAPID-konfigurationen er forberedt, men **er ikke installeret i en live database eller afprøvet med rigtige push-beskeder i denne leverance**.


## Test

Kør npm test, npm run typecheck, npm run lint og npm run build. Med den lokale server på port 5173 og Playwright Chromium installeret (eller BROWSER_EXECUTABLE sat til Chromium) kan du køre npm run test:browser, npm run test:mock, npm run test:navigation og node tests/real.cjs. Den sidste test bruger eksterne datakilder og skriver et lokalt skærmbillede.

Kør node tests/markets.cjs med serveren åben for at teste eksterne nyheder, perioder og skift af kryptovaluta.

## Min portefølje og nyhedssøgning

De to lister bruger manuelt angivne beløb i DKK. Der udføres ingen handler eller automatisk valutakonvertering. Listen gemmes i localStorage med en separat nøgle for gæster og hver loginidentitet. Det er lokal lagring og giver ikke fortrolighed over for andre med adgang til browserprofilen. Analysen foregår lokalt. Symboler sendes til dataserveren ved opslag efter fondsdata og nyheder. Beløb sendes ikke.

### Beregning

- Hver positiv position får sin andel af den samlede værdi. Tomme felter og nul indgår ikke. Der beregnes største position, de tre største tilsammen, fordeling på aktivtyper og et effektivt antal positioner på 1 divideret med summen af de kvadrerede vægte. Eksempelvis giver to lige store positioner 2, mens 80/20 giver cirka 1,47. Målet tager ikke højde for korrelationer eller antallet af underliggende værdipapirer i fonde.
- Hver fond bidrager med sin vægt gange aktieandelen gange den normaliserede sektorfordeling. Kun positive aktieandele på højst ca. 100 % og sektorsummer mellem 98 og 102 % accepteres. Manglende dækning samt øvrige aktiver lægges under øvrigt / ukendt. Kryptovalutaer vises separat. Belånte produkter og derivater kan have en helt anden eksponering end de rapporterede beholdninger.
- Overlap bygger på præcist matchende symboler blandt direkte aktier og rapporterede topbeholdninger. Forskellige aktieklasser, dobbeltlistede selskaber og øvrige beholdninger kan mangle. Det viste tal er summen af de observerede andele i det enkelte selskab.
- Katalogerne fungerer som øjebliksbilleder. Nyheder og portefølje bruger det udvidede katalog. Aktiesiden har sit eget aktiekatalog. Søgning viser op til 40 match ad gangen. ETF-filtret omfatter også enkelte andre børshandlede produkter. Tjek navnet, da et symbol også kan bruges for en kryptovaluta.
- Nye tekster er på dansk og engelsk. Ved andre sprogvalg er enkelte felter på engelsk.

### Datagrundlag pr. 22. december 2026

- Nasdaq aktier og sektorer https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=10000&offset=0&download=true
- Nasdaq ETF-katalog https://api.nasdaq.com/api/screener/etf?tableonly=true&limit=9999&offset=0&download=true
- Supplerende sektorinddeling for amerikanske selskaber https://github.com/datasets/s-and-p-500-companies og udvalgte manuelt grupperede udenlandske selskaber. Inddelinger fra forskellige kilder er tilpasset fælles kategorier og kan afvige.
- Fondsfordeling og største beholdninger fra Yahoo Finance på den enkelte fonds holdings-side. Linket i analysen viser kilden. Hentedato er ikke opgørelsesdato. Serveren gemmer gyldige resultater i op til seks timer. Hvis kildens format ændres, vises ukendt dækning.
- Ekstra feeds for fonde, ETF'er og krypto fra Google News og Yahoo Finance filtreres efter symbol eller navn. Dækningen er ikke fuldstændig. Eksterne vilkår og distributionsrettigheder skal afklares før offentlig lancering.
