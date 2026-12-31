# Test strategy

## Local baseline

- `npx tsc --noEmit`
- `npx expo-doctor`
- `npx expo export --platform web`

## Required fixtures

- GTIN `5607047005859`
- GTIN `5601312180692`
- GTIN `8413178360180`
- Empty ingredients
- Pork-free text
- Gelatin with unspecified source
- Arbitrary text
- Stale green cache entry
- Multilingual pork terms

No full external dataset or credentials belong in tests or Git.
