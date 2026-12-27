# Quadrevo

## Architecture
- Tauri 2 hosts the HTML interface in frontend/ and the Rust backend in src-tauri/.
- Video libraries and their caches stay outside the application package.

## Constraints
- Do not use Claude Code.
- Compile after each application change.
- Preserve existing library settings and cached previews when changing identifiers or cache paths.
- The maintained interface is frontend/index.html. The legacy sync command can overwrite it.

## Validation
- Run npm run build with Cargo available on PATH.
- There is no release pipeline or automated test suite yet.
