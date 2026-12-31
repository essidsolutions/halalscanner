# Architecture

## Current checkout

- Expo SDK 58 React Native app for iOS, Android and web.
- `App.tsx` is currently the route and screen implementation.
- `src/openFoodFacts.ts` combines Open Facts lookups, local records and conservative rules.
- `src/haramDatabase.ts` contains deterministic product and ingredient rules.
- `src/storage.ts` provides AsyncStorage persistence.
- `src/offlineDatabase.native.ts` provides native SQLite.
- `src/offlineDatabase.web.ts` provides a browser-storage fallback.

## Intended boundary

- Expo remains the presentation and platform client.
- FastAPI owns import, moderation and public read APIs.
- PostgreSQL owns authoritative products, formulations, evidence and decisions.
- DuckDB is an ingestion inspection tool, not a runtime database.
- SQLite remains a device cache and offline package format.
- A verified certification source is required before `certified` status.

## Status types

`halal`, `haram`, `doubtful`, `unknown`, `not_found`, `network_error` and
`needs_review` must remain semantically distinct. `Haram` and `doubtful` are not
interchangeable.
