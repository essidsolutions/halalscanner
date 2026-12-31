# HalalScanner

An Expo/React Native mobile app for iOS and Android that checks products
by barcode or manually entered ingredients. The app is free and includes an
optional donation/support section.

## Run locally

```sh
npm install
npm start
```

Press `i` for iOS or `a` for Android from the Expo terminal. A physical device
can be used with the Expo Go app.

## Web version

```sh
npm run web
```

The exported web build can be created with:

```sh
npx expo export --platform web
npx serve dist
```

On web, the bottom navigation includes **Submit** and **Admin**.

## Public website

The web version is a public landing page with:

- App Store and Google Play download CTAs
- A barcode and ingredient scanner overview
- Product comparison and offline-data information
- Missing-product submission CTA
- Open Food Facts attribution and links
- Responsive desktop and mobile presentation

Public web routes use hashes for static hosting compatibility:

- `/` - public landing page
- `/#submit` - product submission form
- `/#admin` - local demo administrator area
- `/#search` - public product search by name or barcode

## Administrator dashboard

The `/#admin` dashboard includes:

- Overview metrics for products and submission statuses
- A submission queue with pending, approved, and rejected filters
- Submission detail review with barcode, brand, ingredients, and label image
- Approve-and-publish and reject workflows
- Product search, create, edit, and delete operations
- Ingredient and halal-status management
- Global database publish and last-update metadata
- Website submission and announcement settings
- Administrator activity history

The current dashboard stores data in browser storage and is an operational
MVP. Production requires server-side authentication, shared database storage,
auditable moderation, and secure API endpoints.

Configure real download links with environment variables:

```sh
EXPO_PUBLIC_APP_STORE_URL=https://apps.apple.com/app/your-app
EXPO_PUBLIC_GOOGLE_PLAY_URL=https://play.google.com/store/apps/details?id=your.package
npm run web
```

## Appearance and languages

- Settings includes persisted **Dark** and **Light** themes.
- Settings includes **English**, **Arabic**, **French**, **Portuguese**, and
  **German** language choices.
- Arabic enables right-to-left layout direction.
- Theme and language preferences are saved locally on the device or browser.

## Complete UI and localization audit

- Primary mobile and web product screens use the shared translation system.
- English, Arabic, French, Portuguese, and German labels cover the core app,
  submission, admin, Compare, Watchlist, Settings, privacy, offline, and
  public website flows.
- Arabic uses RTL layout direction.
- Dark and Light themes provide explicit text and surface colors for cards,
  navigation, inputs, prayer sections, comparison results, watchlists,
  settings subviews, admin areas, and submission forms.
- Mobile navigation sizing and spacing adapt to compact and larger screens.
- Submit and Compare controls remain visible and reachable without overlapping
  the bottom navigation.
- Location fallback, notification limitations, camera overlays, missing-product
  submission, and offline database fallbacks are guarded for simulator and
  Expo Go limitations.

## Theme and RTL bug fixes

- Light appearance now styles the Settings profile, support card, menu rows,
  theme choices, bottom navigation, and outer app background consistently.
- Arabic selection applies the RTL root direction and localized bottom-navigation
  labels.
- Settings Appearance and Language labels are available in the supported
  languages.
- Theme choice cards use active borders and readable selected-state backgrounds
  in both dark and light modes.

### Local admin demo

Open **Admin** and sign in with:

```text
Password: admin
```

This local implementation stores products, submissions, and website settings in
the browser. It is suitable for a demo but not shared or secure production
administration.

## Data source

Barcode product data is retrieved from the Open Food Facts family of databases:
Open Food Facts, Open Products Facts, Open Beauty Facts, and Open Pet Food Facts.
UPCitemdb is used as a metadata fallback. Missing or incomplete records are
displayed as needs review.

Halal results are preliminary guidance based on clearly known and potentially
doubtful ingredient terms. Users should verify ingredient sources and official
halal certification before making a final decision.

## Implemented features

- Camera barcode scanning on iOS and Android
- Numeric barcode paste and manual lookup
- Multiple open-data product source checks
- Preliminary ingredient and halal-status analysis
- Live device-location prayer-time calculation
- Prayer-time fallback before location permission is granted
- Persistent watchlist
- Persistent scan history
- Shopping list with purchased-item management
- Offline cache of recently scanned products
- Indexed local SQLite offline database
- Inline missing-product submission form
- Allergen selection
- Push notification permission and test notification setup
- Product and ingredient submission form
- Browser-local web admin dashboard
- Product submission approval and rejection
- Product management and website settings
- Privacy and feedback screens
- Optional donation website link
- Responsive mobile and web layouts
- Native mobile bottom navigation with compact and standard layouts
- Accessible tab states and tap targets

## Run with optional donation link

Set a public donation URL before starting or exporting:

```sh
EXPO_PUBLIC_DONATION_URL=https://example.com/donate npm start
```

For a web build:

```sh
EXPO_PUBLIC_DONATION_URL=https://example.com/donate npm run web
```

When the environment variable is absent, the app explains that a donation URL
has not been configured.

## Visual and media kit

The branded app assets are in [assets/](/Users/mcessid/Projects/halalscanner/assets)
and the reusable store/social variants are in
[media-kit/](/Users/mcessid/Projects/halalscanner/media-kit).

- iOS and Android app icon
- Adaptive Android foreground and background
- Android monochrome icon
- Mobile splash artwork
- Web favicon
- PWA 192px and 512px icons
- 1024px and 512px store icons
- 1200×630 social preview
- 1536×1024 promotional banner

## Production boundaries

The current implementation is an MVP and intentionally uses browser/device
local storage.

- Admin password `admin` is only a local demo credential.
- Product submissions are not shared across devices.
- Data does not include server-side authentication or encryption.
- Push notifications are app-level setup and do not yet update watchlist items
  from a remote server.
- Offline cache contains recently scanned records only; it is not a full
  downloadable product database.
- Donation handling requires an external donation page or an App Store/Google
  Play billing integration.
- Halal classifications require human verification and/or certified halal
  database sources; automated ingredient matching is not a religious ruling.

## Hardcoded haram database

The app includes a multilingual deterministic rule database in
[haramDatabase.ts](/Users/mcessid/Projects/halalscanner/src/haramDatabase.ts).

Classification precedence:

1. Exact barcode match
2. Product name, brand, and ingredient-name match
3. Explicit haram ingredient database
4. Doubtful ingredient database
5. Generic no-match review state

The reported barcode `5601312180692` is explicitly classified as haram because
its product name is `Carne de Porco à Portuguesa`. The same database includes
pork, pig, alcohol, blood, gelatin, and doubtful additive terms across
English, Portuguese, French, German, Spanish, Arabic, and related variants.

## Recommended production migration

Before public release:

1. Replace local storage with authenticated server-side APIs and a database.
2. Replace the demo admin login with role-based authentication.
3. Add server-side moderation, audit logs, image storage, and rate limits.
4. Build a verified halal certification and ingredient-source database.
5. Use push-notification servers for watchlist and ingredient change alerts.
6. Configure location and notification native permissions for store builds.
7. Add a real donation provider or store-compliant in-app purchase flow.

## Offline and data integration research

### Recommended local database

- **expo-sqlite** is included and used for an indexed local product database.
  It supports iOS, Android, Expo Go, web, full-text search options, and persistent
  SQL storage. It is suitable for a packaged barcode index and recent lookup cache.
- **Open Food Facts bulk exports** are the preferred source for a complete
  offline product database. Available formats include nightly MongoDB dumps,
  CSV, and Parquet.
- A production app should use an offline SQLite database imported from a
  curated/converted Open Food Facts export, with barcode as the primary key.

### API and contribution libraries

- **@openfoodfacts/openfoodfacts-nodejs** is the official JavaScript/TypeScript
  SDK and Apache-2.0 licensed.
- **openfoodfacts-react-native** is an Apache-2.0 project for sending product
  data and photos to Open Food Facts. It is maintenance-status limited and should
  be reviewed before production use.
- **openfoodfacts-dart** is an Apache-2.0 API wrapper for Flutter, not required
  for the current React Native app.
- **Open Food Facts server** is AGPL-3.0; it should only be used by hosting or
  forking the server itself, not as a client dependency.

### Reuse and attribution

Open Food Facts database exports are licensed under ODbL. Individual fields are
under DbCL and product images have additional CC-BY-SA considerations.
Redistributing a derived/offline database requires ODbL attribution, clear
license notices, and redistribution of database changes under Share-Alike.

### Missing-product workflow

When a barcode is not found, the scanner:

1. Shows the scanned barcode as needs review.
2. Offers **Submit product for check**.
3. Collects product name, brand, ingredient list, and optional label image URL.
   Product name and ingredient list are optional; barcode is required.
4. Saves the submission to the local/admin submission queue.
5. Allows an administrator to approve it into the managed product database.

## Runtime and simulator notes

- Prayer-time calculations fall back to built-in default times when location
  permission or simulator location is unavailable.
- In iOS Simulator, location can be configured through `Features > Location >
  Custom Location` or a predefined location.
- Camera scan guides are rendered outside `CameraView` because React Native
  does not support arbitrary children on that component.
- Expo Go has notification limitations on SDK 53 and later. Local notification
  setup is gated to physical devices; remote push delivery requires an Expo
  development build or standalone build.
