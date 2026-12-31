#!/usr/bin/env bash
set -euo pipefail

npx tsc --noEmit
npx expo-doctor
npx expo export --platform web
npm run test:w001
npm run test:w026
cd backend
.venv/bin/pytest -q
