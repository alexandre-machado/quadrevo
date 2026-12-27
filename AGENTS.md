# Quadrevo

## Architecture
- Tauri 2 hosts the HTML interface in frontend/ and the Rust backend in src-tauri/.
- Video libraries and their caches stay outside the application package.

## Constraints
- Do not use Claude Code.
- Compile after each application change.
- Preserve existing library settings and cached previews when changing identifiers or cache paths.
- Maintain frontend/index.html as the shared interface.
- Keep the English source and Portuguese localization in sync.

## Validation
- Run npm run build.
- Run node scripts/test-website.cjs after building.
- Maintenance notes are in docs/maintenance.md.
