# Data model

## Authoritative entities

- `gtin` text primary identifier, preserving leading zeros.
- `market` normalized country or region.
- `product_observation` source, source ID, names and timestamp.
- `formulation_observation` ingredients and source evidence.
- `ingredient_name` multilingual normalized terms.
- `assessment` review state, status, rule version and evidence.
- `assessment_evidence` references to formulation or certification.
- `submission` user correction/review request.
- `offline_package` market, version and checksum.

## Separation rule

Imported observations must not overwrite an existing reviewed decision. Reviews
have precedence and explicit override evidence.
