# ihatetool

ihatetool is a browser and Windows toolbox with 546 utilities for PDFs, images, files, text, media, data and code. File-processing tools run on your device. Utilities that explicitly fetch a URL require a network connection.

| Directory | Contents |
| --- | --- |
| `dist/` | Deployable HTML, client bundles, tool assets, metadata and site pages |
| `scripts/` | Generators for the public information pages and tool directory |
| `checks/` | Build integrity, browser workflows, tool startup, offline assets and analytics tests |

## Local development

Use Node.js 22.12 or later and Python 3. Run `npx wrangler dev` from the repository root. The site runs from the bundled build in `dist/`. The editable source for its compiled tool components is unavailable. Website copy and deployment changes should preserve both HTML pages and their corresponding navigation payloads.

## Cloudflare deployment

Activate `ihatetool.site` as a Cloudflare zone in your account. Run `npx wrangler login` and then `npx wrangler deploy` from the repository root. Wrangler serves `dist/` and binds the production hostname using `wrangler.jsonc`.

Windows distribution uses an MSIX package submitted through Microsoft Partner Center. The Store listing supplies the install screen, and Windows Settings supplies the uninstall confirmation. See [the Windows branch build and Store guide](https://github.com/BuildByAman/ihatetool/blob/windows/desktop/README.md).

Check `/all-tools/`, `/privacy/`, `/robots.txt`, `/llms.txt` and `/sitemap.xml` after deployment. The sitemap uses `https://ihatetool.site` as the canonical origin.

## Language switcher

Website pages default to English and also have language-prefixed URLs, such as `/en/`, `/hi/` and `/hi/tools/json-formatter/`. The header updates the current URL when you apply a language, and regular page links retain the selected prefix. The Cloudflare Worker serves all 100 locale prefixes from the same static export. Unprefixed URLs remain available in English and stay canonical for search engines. The offline Windows app continues to store its language preference locally. Translated website copy and tool interface labels are served by the Cloudflare Workers AI binding in `wrangler.jsonc`. The model supports 100 languages. The client and Worker use a generated list of public interface phrases, and the Worker rejects other input. Tool data stays out of the translation path. English remains available if the service is offline. The offline Windows app includes only the bundled Hindi, Spanish and French menu translations.

Run `python scripts/build-language-catalog.py` after updating website copy or tool bundles. Run `node checks/check-language-worker.mjs` and `node checks/check-language.cjs` to test the Worker and browser flow. Enable Workers AI on the target Cloudflare account before deploying. Inference uses that account’s Workers AI quota.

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

Browser checks need Playwright and Chromium. Install Playwright with `npm install --no-save playwright` and set `IHATETOOL_CHROMIUM` to a Chromium executable if needed. The catalog test checks startup on each tool, while browser workflows exercise input and output on selected tools.

## Support

Report reproducible issues to [aman@ihatetool.site](mailto:aman@ihatetool.site). Include the tool URL, browser or Windows version, and a short sample with sensitive details removed.

