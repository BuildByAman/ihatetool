# ihatetool

ihatetool is a browser and Windows toolbox with 546 utilities for PDFs, images, files, text, media, data and code. File-processing tools run on your device. Utilities that explicitly fetch a URL require a network connection.

| Directory | Contents |
| --- | --- |
| `dist/` | Deployable HTML, client bundles, tool assets, metadata and site pages |
| `desktop/` | Go and WebView2 application, Windows setup scripts and MSIX template |
| `scripts/` | Generators for the public information pages and tool directory |
| `checks/` | Build integrity, browser workflows, tool startup, offline assets and analytics tests |

## Local development

Use Node.js 22.12 or later and Python 3. Run `npx wrangler dev` from the repository root. The site runs from the bundled build in `dist/`. The editable source for its compiled tool components is unavailable. Website copy and deployment changes should preserve both HTML pages and their corresponding navigation payloads.

## Cloudflare deployment

Activate `ihatetool.site` as a Cloudflare zone in your account. Run `npx wrangler login` and then `npx wrangler deploy` from the repository root. Wrangler serves `dist/` and binds the production hostname using `wrangler.jsonc`.

The Windows ZIPs are release artifacts. To offer direct downloads, place `ihatetool-windows-x64.zip` and `ihatetool-windows-arm64.zip` under `dist/downloads/`, then run `python scripts/build-pages.py` before deploying. The Windows page is usable without a ZIP and explains where to build it. See [the Windows build and Store guide](desktop/README.md).

Check `/all-tools/`, `/privacy/`, `/robots.txt`, `/llms.txt` and `/sitemap.xml` after deployment. The sitemap uses `https://ihatetool.site` as the canonical origin.

## Analytics

Set `googleMeasurementId` and `clarityProjectId` in `dist/analytics-config.js` when you have IDs. Empty values disable the corresponding providers. Analytics loads only after consent on the production About, Contact, Privacy and Windows pages. It stays off in tool workspaces and the desktop app. Visitors can change their preference on the Privacy page. Configure provider-side masking and verify events on the deployed site before enabling collection.

The homepage has a Microsoft Store mark. Add the real listing URL when the Store submission is published.

## Verification

```sh
python checks/check-build.py
node checks/check-offline.mjs
node checks/check-analytics.cjs
node checks/check-browser.cjs
node checks/check-tool-mounts.cjs
npx wrangler deploy --dry-run
```

Browser checks need Playwright and Chromium. Install Playwright with `npm install --no-save playwright` and set `IHATETOOL_CHROMIUM` to a Chromium executable if needed. The catalog test checks startup on each tool, while browser workflows exercise input and output on selected tools. Run `go test ./...` in `desktop/` for the local asset server. Native Windows installation, uninstall and Store certification require Windows testing.

## Support

Report reproducible issues to [aman@ihatetool.site](mailto:aman@ihatetool.site). Include the tool URL, browser or Windows version, and a short sample with sensitive details removed.
