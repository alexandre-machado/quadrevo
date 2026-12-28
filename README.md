# Quadrevo

A cross-platform local video gallery built with Tauri 2 and Rust. The web edition keeps video data in the selected folder.

## Run

On Windows, open Quadrevo.exe. To select a library for one session, use Quadrevo.exe --library "E:\Videos".

Choose a folder to browse its videos. Settings are stored in the system application configuration directory. The cache is stored in .quadrevo-cache inside the library. Existing .galeria-cache folders remain supported.

The website offers the browser edition, a Windows executable, and the Microsoft Store product. The standalone executable requires WebView2 and is currently unsigned.

## Build

Install Node.js, Rust, and the Tauri 2 prerequisites for your platform. Run npm ci followed by npm run build to create the release executable without an installer. Use npm run bundle for platform packages or npm run dev for development. The Tauri launcher locates Cargo in the standard Rust installation directory if it is missing from PATH.

On Windows, npm run update builds the debug executable and copies it to Quadrevo.exe. Close the app before replacing it.

## Interface and localization

The shared interface is in frontend/index.html, with theme styles in frontend/theme.css and the native bridge in frontend/native.js. The browser adapter is in site/web-native.js. The interface detects English or Portuguese from the system/browser language and falls back to English. Users can override the language in the language menu. The preference is stored on the device.

The Manrope font license is in frontend/fonts/OFL-Manrope.txt. The original icon is quadrevo-icon.svg. Regenerate Tauri icons with npx tauri icon quadrevo-icon.svg.

The Rust backend in src-tauri/src/main.rs handles scanning, file access, and caching. See [maintenance notes](docs/maintenance.md) for the thumbnail queue and player internals.

## Website

Run node scripts/build-website.cjs after building the Windows executable to generate artifacts/website. Run node scripts/test-website.cjs for the browser integration test. The Cloudflare workflow builds the Windows executable, deploys the website, and verifies its SHA-256 checksum. Configure the Cloudflare account ID and API token in GitHub Actions secrets.

The Validate Quadrevo workflow runs on pull requests and pushes to main. It installs dependencies, builds the Windows app, and runs the browser, localization, download checksum, and privacy checks. Run npm run test:web locally after building.

The Publish Windows release workflow builds the unsigned Windows executable and MSI installer, with SHA-256 checksums, when a version tag matches the Tauri version and points to a commit on main. Use `desktop-vX.Y.Z` for a GitHub-only release. A `vX.Y.Z` tag also triggers the Microsoft Store workflow, which can publish an update to the Store.

## Microsoft Store (Windows)

Store listing materials are in artifacts/store-listing/. Generated MSIX packages are stored under artifacts/store/ and are excluded from Git.

Install the Windows SDK for MakeAppx, along with Node.js and Rust. Run npm run store:dev for a test package with a temporary identity. The _DEV package must not be submitted to the Store.

After reserving the name in Partner Center, copy store/identity.example.json to store/identity.local.json. Set name, publisher, and publisherDisplayName to the exact product identity values. The local file is excluded from Git.

Run npm run store:build to generate the submission package. The version comes from src-tauri/tauri.conf.json. The final MSIX revision is zero. Increment the app version for each release. Microsoft signs Store-distributed packages. Local MSIX installation requires a trusted certificate matching the publisher.

The app uses WebView2 and full-trust desktop execution. Explain the need for runFullTrust during certification. Complete the product listing and certification in Partner Center.

See [MSIX requirements](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/app-package-requirements) and the [Store checklist](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist).

### GitHub Actions

The Microsoft Store workflow builds MSIX packages and publishes updates for tags matching the Tauri version, such as v0.1.1. Manual runs default to no publication. The product ID is 9N1R4FB7CQR9.

1. In Partner Center, obtain the product identity. Set GitHub Actions variables STORE_PACKAGE_NAME, STORE_PUBLISHER, and STORE_PUBLISHER_DISPLAY_NAME to the exact values.
2. Run Actions > Microsoft Store > Run workflow with publication disabled. Download store-msix and complete the first submission in Partner Center. Automated updates require an already published product.
3. Associate a Microsoft Entra tenant and application with Partner Center as described in the [Microsoft documentation](https://learn.microsoft.com/en-us/windows/apps/publish/msstore-dev-cli/github-actions?tabs=msix). Grant the required submission role.
4. Configure GitHub Actions secrets MSSTORE_TENANT_ID, MSSTORE_SELLER_ID, MSSTORE_CLIENT_ID, and MSSTORE_CLIENT_SECRET. Keep the secret value in secret storage only.

The workflow stops if a submission is pending so that draft changes are preserved.
