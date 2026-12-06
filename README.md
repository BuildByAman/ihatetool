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

Activate `ihatetool.site` as a Cloudflare zone in your account. Run `npx wrangler login` and then `npx wrangler deploy` from the repository root. Wrangler serves `dist/` and attaches the Worker to the `ihatetool.site/*` zone route. Keep the existing apex record proxied through Cloudflare in the same zone. The route reuses that DNS record and does not try to create a Worker Custom Domain.

Windows distribution uses an MSIX package submitted through Microsoft Partner Center. The Store listing supplies the install screen, and Windows Settings supplies the uninstall confirmation. See [the Windows branch build and Store guide](https://github.com/BuildByAman/ihatetool/blob/windows/desktop/README.md).

Check `/all-tools/`, `/privacy/`, `/robots.txt`, `/llms.txt` and `/sitemap.xml` after deployment. The sitemap uses `https://ihatetool.site` as the canonical origin.

## Google Search Console

Add a **Domain** property for `ihatetool.site` and verify it with the TXT record Google provides in Cloudflare DNS. In **Sitemaps**, submit `https://ihatetool.site/sitemap.xml` once. It lists the public canonical pages, including all 546 tools. Use the **Page indexing** report to see which URLs Google indexed and the **URL Inspection** tool to check a specific page. Sitemap submission helps Google discover URLs. Google decides when to crawl and index each page.

The homepage defines **ihatetool** as the site name in `WebSite` structured data. Public pages share branded titles, canonical URLs and the website's Open Graph site name.

## Language switcher

The language switcher in the website header offers English, Simplified Chinese, Japanese, French and Arabic. Each language has a shareable URL such as `/en/`, `/zh/contact/` or `/ja/tools/pdf-merge/`. Unprefixed URLs default to English. Translated interface copy is rendered in the browser from bundled dictionaries in `dist/locales/`. Tool inputs and files are not submitted to a translation service. English URLs remain canonical for search engines.

Use `python scripts/build-language-catalog.py` to extract public source phrases when refreshing the bundled dictionaries. Run `node checks/check-language-worker.mjs` and `node checks/check-language.cjs` to verify the routes and browser behavior.

## Analytics

Set `googleMeasurementId` and `clarityProjectId` in `dist/analytics-config.js` when you have IDs. Empty values disable the corresponding providers. Analytics and analytics storage are enabled by default across the production website. Saved opt-outs are respected, and analytics stays off in the desktop app. Clarity masks page content. Visitors can change their preference on the Privacy page. Configure provider-side masking and verify events on the deployed site before enabling collection.

Install ihatetool on Windows from the [Microsoft Store listing](https://apps.microsoft.com/detail/9P3RWFQ5TPCV).

## Live visitor total

The homepage badge refreshes every 15 seconds while visible. The first new browser contributes one visit. The SQLite-backed Worker Durable Object deduplicates the random browser ID across pages and reloads. Browsers count separately across devices or after clearing site storage.

To add a verified historical total, set the Worker variable `VISITOR_BASELINE` to a nonnegative integer from the GA4 **Total users** report for the period ending before the live counter starts. Historical totals are aggregate-only, so returning historical visitors cannot be deduplicated against the new browser IDs. The first Worker deployment creates the counter storage using the migration declared in Wrangler.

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

