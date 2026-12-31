# Project status

| ID | State | Evidence / risk | Next |
|---|---|---|---|
| W000 | complete | Baseline audit; TypeScript pass; Expo Doctor 20/20; web export pass | W026 |
| W001 | complete | Vitest 8/8; exact pork fixtures; empty/doubtful/unverified paths conservative | W002 |
| W002 | complete | FastAPI + PostgreSQL-ready models; 3/3 API tests; migration cycle pass; health pass | W003 |
| W003 | complete | Synthetic 3-product import; 6/6 backend tests; migration 002; idempotency/quarantine pass | W004 |
| W004 | complete | GTIN/UPC validation, search and exact pork resolution; 11/11 backend tests | W005 |
| W005 | complete | Shared JSON rule set; client/backend conformance; 18/18 client fixtures; 14/14 backend tests | W006 |
| W006 | complete | Typed API client, timeout/dedup/base URL, stale-response guard; 23 Vitest/W026 9/9 pass | W007 |
| W007 | complete | Bearer admin routes, optimistic revision, audit events, approved/rejected tests | W008 |
| W008 | complete | Duplicate demand, correction validation and market/source fields; 17/17 backend tests | W009 |
| W009 | complete | Portugal synthetic SQLite package and manifest; checksum test; 18/18 backend tests | W010 |
| W010 | complete | Admin coverage endpoint; benchmark CLI; 19/19 backend tests; false-green explicitly unmeasured | W011 |
| W011 | complete | Certification migration/endpoints; scope, expiry, revoke tests; 20/20 backend suite | W012 |
| W012 | complete | Local beta rehearsal passes: Expo Doctor, web export, 23 Vitest, 9 Playwright, 20 backend tests | W013 |
| W013 | complete | PT/ES/EN/FR/DE/AR pork aliases; 29/29 Vitest conformance fixtures | W014 |
| W014 | complete | E/INS registry, 33/33 Vitest and 23/23 backend tests pass | W015 |
| W015 | complete | Server provider contract added; fixture exact-GTIN, disabled UPCitemdb default, wrong-GTIN/dedup tests; 16 targeted backend tests | W016 |
| W016 | complete | Incremental checksums, unchanged runs, formulation updates, negative-cache invalidation and locked CLI dry-run; 5 targeted tests | W017 |
| W017 | complete | Versioned SQLite fixture packs for PT/ES/FR/DE/GB/BE/NL, SHA-256 manifests, delta and integrity verification; 2 pack tests | W018 |
| W018 | complete | Authorized retailer feed preview module, GTIN/rights/market/duplicate quarantine and synthetic tests; 7 enrichment/importer tests | W019 |
| W019 | pending | No formal regression suite | W019 |
| W020 | pending | No backup system | W020 |
| W021 | pending | No workflow | W021 |
| W022 | pending | No monitoring | W022 |
| W023 | pending | No privacy/security review | W023 |
| W024 | pending | No deployment config | W024 |
| W025 | pending | No store assets/config | W025 |
| W026 | complete | Playwright 9/9 pass across 320,390,759,760,768,1024,1440 and public routes; mobile menu and overflow pass | W001 |
