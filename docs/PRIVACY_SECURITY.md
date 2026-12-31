# Privacy and security readiness

## Data inventory

- Scan history and preferences may remain on device and are optional.
- Product submissions collect GTIN, optional name/ingredients/image metadata and a contact hash only when provided.
- Location is not required for core scanning.
- Admin evidence retains issuer, scope and reviewer audit fields.

## Controls

- Clear device history and export personal data locally.
- Retain submissions only for moderation/review; deletion requests require an owner-operated workflow.
- API validates GTIN and payload fields, uses parameterized ORM queries and bearer admin authentication.
- Logs must redact GTINs and contact identifiers for public observability.
- CORS and upload permissions require deployment-specific review.
- This draft is not a legal compliance determination.
