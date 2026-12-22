# Project memory

## Product intent & audience

- **Klarsyn v8**: dansk aktie- og portefølje-app importeret fra `Klarsyn-v8.zip` (zip beholdt i projektroden som backup).
- Funktioner: kurser, watchlist, prisalarmer, nyheder, porteføljeanalyse.
- Målgruppe: dansksprogede brugere, der vil følge aktier og analysere deres portefølje.

## Brand personality & voice

- Dansk sprog i UI og kommunikation.

## Visual design & UX direction

- (Endnu ikke undersøgt i detaljer — appens UI/stack er arvet fra zip-filen.)

## Decisions, constraints & rationale

- Stack: Vite + React + Supabase.
- Projektet type-tjekker og bygger uden fejl efter import; afhængigheder installeret.
- Tre Supabase edge-funktioner udrullet: kurser, nyheder/analyse, prisalarmer — henter rigtige markedsdata via serveren.
- Appen kræver forbindelse til brugerens Supabase-projekt for at fungere fuldt ud; autentificering/data håndteres via Supabase.

## Open questions & assumptions

- Hvilket Supabase-projekt skal appen tilsluttes, og er det allerede konfigureret?
- Hvilken markedsdata-udbyder bruger edge-funktionerne, og er API-nøgler sat op?
- Skal UI/branding tilpasses (farver, typografi, layout) ud over den importerede version?