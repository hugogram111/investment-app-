# Project memory

## Product intent & audience

- **Klarsyn v8**: dansk aktie- og portefølje-app importeret fra `Klarsyn-v8.zip` (zip beholdt i projektroden som backup).
- Funktioner: kurser, watchlist, prisalarmer, nyheder, porteføljeanalyse.
- Målgruppe: dansksprogede brugere, der vil følge aktier og analysere deres portefølje.

## Brand personality & voice

- Dansk sprog i UI og kommunikation.

## Visual design & UX direction

- Appen bruger blå som primær farve i egne toner.
- Profil-siden har en gæstetilstand: et Facebook-agtigt profil-kort i appens blå farver — blåt banner med Klarsyn-øjet som vandmærke, rund profilcirkel med initialer, "Redigér profil" (navn + kort beskrivelse), "Gæst siden"-dato og grøn gemme-bekræftelse.
- Gæsteprofil-data gemmes lokalt på enheden; ved login erstattes gæstekortet af den normale konto-visning.
- UI-tekst håndteres via oversættelsesfiler (i18n- mønster).

## Decisions, constraints & rationale

- Stack: Vite + React + Supabase.
- Projektet type-tjekker og bygger uden fejl; afhængigheder installeret.
- Tre Supabase edge-funktioner udrullet: kurser, nyheder/analyse, prisalarmer — henter rigtige markedsdata via serveren.
- Appen kræver forbindelse til brugerens Supabase-projekt for at fungere fuldt ud; autentificering/data håndteres via Supabase.
- Gæstetilstand er bevidst adskilt fra login-tilstand: lokal lagning af profildata til gæster, Supabase til rigtige konti.

## Open questions & assumptions

- Hvilket Supabase-projekt skal appen tilsluttes, og er det allerede konfigureret?
- Hvilken markedsdata-udbyder bruger edge-funktionerne, og er API-nøgler sat op?
- Skal gæsteprofilens lokalt gemte data senere migreres til en konto ved login?