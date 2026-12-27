# Quadrevo maintenance

## Interface and storage

The shared interface is in `frontend/index.html`, with CSS in `frontend/theme.css` and the desktop bridge in `frontend/native.js`. The website uses the adapter in `site/web-native.js`. The initial path, audio, size, and date arrays are legacy placeholders and must remain aligned if populated. After permission is granted, use `File.size` for file size.

Folder selection and refresh scan subfolders. Derived data is stored in `.quadrevo-cache` or an existing legacy `.galeria-cache`. The browser remembers the directory handle in IndexedDB. The web adapter stores video-derived data in the selected folder. It does not send library data to the server.

Use authorized files and Blob URLs for frame capture. Loading through `file://` can prevent canvas access. Cache keys include the path, size, and modification time.

## Thumbnail queue

`display` starts `buildPosters` for the full collection. `indexCache` compares disk cache names in batches. The generation queue is independent of search. It pauses while scrolling and resumes without losing its position.

`nextPoster` prioritizes the hovered card, then visible cards, then the remaining files. Up to two independent captures run after the pause. Each task removes a file from the queue before awaiting the read. A new scan waits for earlier tasks to finish to maintain the global limit of two captures. `posterBatch` invalidates an older scan. Scrolling cancels the hovered preview.

GIF frames are encoded in a local Web Worker per capture. The worker receives transferable pixels and terminates when finished. If workers are unavailable, encoding falls back to the page. JPEG capture does not start a worker.

`capture` generates a 480 × 270 JPEG at 12% of the video or a 240 × 135 GIF at 8 fps. `previewSegments` advances through the video in 10% steps, showing each segment for up to one second. Video and GIF previews use the same sequence. The GIF key includes a version to avoid reusing old animations. The JPEG key remains independent.

Hover always starts the video preview. A GIF is generated in parallel and serves as a fallback if video playback fails or takes more than 2.5 seconds. `ImageDecoder` and canvas display frames at 8 fps. `session` invalidates stale responses.

Failed JPEGs are retried on the next scan. GIF retry markers are stored in localStorage and retried after JPEGs. Remove a marker only after saving successfully.

## Player

The `screen` footer contains file size, duration, tracks, and notices. The player uses custom controls inside `screen` without the native `controls` attribute. Space toggles playback, M mutes, and the vertical arrow keys adjust volume.

The thumbnail is a button inside `timeline`. Moving over it or the bar uses the same horizontal position relative to the seek control. It disappears when the pointer leaves the whole region. Clicking seeks to `seekTarget` without changing the playback state.

The modal timeline uses `thumb`, a second video with the same URL as the player. Release `thumb` before revoking the player's URL when switching or closing videos. Duration comes from player metadata and is refreshed when the video changes.

Fullscreen uses the `screen` container to include the seek notice. F toggles fullscreen. If the browser rejects the request, the `expanded` class fills the window. Arrow keys use `jumpVideo` in the capture phase to prevent a duplicate native seek. Repeated presses within 450 ms increase the step by 10 seconds, up to 60 seconds.

Volume boost uses Web Audio only for authorized Blob files. Gain resets to 1× when changing videos. A compressor limits peaks.

## AC-3 audio

MP4 AC-3 playback uses the embedded `@audio/decode-ac3` decoder. `ac3Track` reads sample tables and `decodeAc3Block` processes two-second blocks without conversion to disk. The fallback requires an authorized `File` and follows player playback. `checkAudio` records decoded audio bytes when available.

## Verification

Use the `[Quadrevo]` console diagnostics to check queue completion, disk cache reuse after reload, quick hover changes, search, Escape, and clicks outside the player. Run `node scripts/test-website.cjs` and `npm run build` after changes.
