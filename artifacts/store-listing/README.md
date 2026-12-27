# Microsoft Store materials

Screenshots in screenshots/ are 1920 x 1080. They render the actual Quadrevo HTML in Chrome with a demonstration library and simulated IPC bridge. The script generates original demonstration media.

In logos/, poster-720x1080.png and poster-1440x2160.png are portrait art. box-1080.png and box-2160.png are square art. The 71, 150, and 300 pixel tiles are Store display icons.

In featured/, Super hero art has no title. Xbox key and titled hero art include the Quadrevo name at the top. Xbox featured square art has no title.

The privacy policies are privacy-policy.md and privacy-policy.pt-BR.md. The en-US.json and pt-BR.json files contain internal listing text and screenshot captions.

Run npm ci and npm run store:assets with Google Chrome installed to regenerate materials. The script uses FFmpeg to create temporary demonstration videos. Use npm run store:assets -- --art-only to regenerate only the artwork.

The Microsoft Store workflow uploads these files as the store-listing artifact. Automated publication currently submits the MSIX package. Updating listing images and text through the Store metadata API remains a separate integration.
