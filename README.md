# Qi Teng Academic Homepage

[Qi Teng’s academic homepage](https://tengqi159.github.io/) uses HTML, CSS and vanilla JavaScript. The checked-in page works as a static site. A Node.js script rebuilds its publication list from the saved records without installing packages.

## Page and interaction

The introduction shows the bilingual name and appointment, research focus, portrait and contact links.

On phones, Research, Papers and Contact stay in the header. Menu opens the full navigation and Escape returns focus to the menu button. A horizontally scrollable row of links works without JavaScript.

Selected venues is a static list of links in `index.html`. The archive shows the paper count for each venue and uses the exact journal or conference name when a link is selected. Keep short labels aligned with `venueAliases` in `assets/site.js`. The list folds on small screens when JavaScript is available.

Each chapter has a pair of inline SVG illustrations in `index.html`. Reuse the shared shapes in the first SVG and keep both scenes at the same aspect ratio. Theme-specific poses and motion live in `assets/day-art.css` and `assets/night-art.css`. The sky and background waves share the animation loop in `assets/page-atmosphere.js`.

Eight illustrations marked with `data-keepsake` lead to the **Stamp book** in the footer. Each stamp links back to its scene. Collecting all eight unlocks the downloadable Zhengzhou postcard. Only stamp names are kept in this tab’s `sessionStorage`. Keep the scene names in `assets/stamps.js` in sync with the markup.

News leads with accepted papers and a short method description. The research note and earlier updates expand independently. Profile groups the Google Scholar metrics under one snapshot date and lists the current appointment with education. The bookshelf uses one spine per paper in the public archive. Each year opens the matching papers. The seven keyword links share their destinations with the five research rows.

Profile ends with `#academic-service`. Conferences are always visible. The journal list lives in `index.html`. Each venue has one `data-field` and featured venues also have `data-selected`. The filters derive the total from the list. Without JavaScript every journal is visible. Reviewer roles imply no specific service year, review count or editorial appointment.

Research connects five questions to papers on activity recognition, efficient neural networks, attention for time series, nonlinear dynamics and graph representation learning. Keep the rows in `index.html` in the same order as the studies in `assets/signal-studies.js`. Use archive links such as `#paper-psdnet` in the HTML. JavaScript upgrades them to walkthrough links. The Canvas views illustrate ideas. Experimental findings appear in the paper viewer.

Collaboration follows Publications. The postmark shows Zhengzhou time using the visitor’s clock and the Asia/Shanghai time zone. Topic checkboxes and background choices tailor the email outline while preserving manual edits. Visitors can undo a reset, copy the current draft or open it in their email client. The page keeps edits in memory and never sends mail. The invitation and direct email links work without JavaScript. The invitation makes no commitments about admission, supervision or funding.

## Finding and sharing papers

The cat above the archive picks papers from the current results without repeating until the set is exhausted. Add a question to `readingQuestions` in `assets/site.js` for each new story. Click a paper’s short name to copy its permanent link. The figure viewer has separate links for individual steps.

The publication list has three views. **Selected** follows the order of `selectedQuestions` in `assets/site.js`. **Most cited** uses saved Scholar counts and **All papers** lists recent work first. Search and year filters cover the whole archive. Reset restores Selected.

`assets/desktop.css` applies from 1280 CSS pixels. The archive uses two columns, then three from 2200 pixels. A wider first row accommodates a partial row of results. Switching between grid and list keeps the active filters and sort order. In compact cards the clickable figure opens the framework. The gold bars in **Most cited** compare each paper with the highest count in the current results.

Search matches method names, titles, authors, venues, DOIs, preprint aliases, research questions and keywords from the paper summaries and findings. An exact method name such as `PSDNet` selects that paper. Press `/` to focus search and Escape to clear the query. Published papers offer BibTeX copying. If clipboard access fails, a dialog provides selectable text.

| Address fragment | Destination |
| --- | --- |
| `#paper-psdnet` | Archive entry, also available without JavaScript |
| `#paper/psdnet` | Original framework figure |
| `#paper/psdnet/1` | First walkthrough step, initially paused |

Use a paper’s `storyId` in place of `psdnet`. **Copy link** shares the current figure or step on the canonical site. Switching steps updates the link in place. Escape, Close or Back returns to the control that opened the viewer. Closing a direct link opens the corresponding archive entry.

## Publication data

Edit publications, contacts and earlier news in `assets/site-data.js`. Keep `profile.contentUpdatedAt` and the content date in the footer aligned. The Scholar snapshot has a separate date in `profile.updatedAt`.

The browser skips OpenAlex when every record is accepted or has verified metadata. Otherwise it updates the list and shows a notice only when a venue, bibliographic detail or paper link changes. OpenAlex never supplies the displayed citation counts.

The weekly sync uses a signed-in browser on the owner’s computer. Pass only the profile ID, Shanghai capture date, metrics and complete list of title/count pairs to `node scripts/refresh-data.mjs --from-browser` through standard input. Never save account credentials, cookies or page HTML. Both metric arrays use the order citations, h-index, i10-index. Use the year shown in the “Since” column. The following abbreviated example illustrates the format.

```json
{
  "profileId": "D5kHbeAAAAAJ", "recordedAt": "2026-12-26",
  "all": [1062, 11, 11], "since": 2021, "recent": [1046, 11, 11],
  "papers": [["Exact title", 267], ["Another title", null]]
}
```

The browser import only updates known records. It checks the account, date, full list, total and both indices before writing. An unmatched title or inconsistent reading needs review. Run `node scripts/build-publications.mjs` and `node --test scripts/*.test.mjs` before publishing the data and matching HTML. The build stamps the data URL with the capture date.

`profile.citationSnapshot` records the capture source and date. Per-paper `citationsUpdatedAt` identifies older counts. Blank counts are unavailable and an explicit zero stays zero. A successful automatic refresh updates the snapshot provenance and date.

`profile.citationHistory` holds earlier Scholar totals in date order. On a new day, a change in the total archives the previous reading, including when the total falls. Keep the newest reading in `profile.metrics` with its date in `profile.citationSnapshot.recordedAt`. The chart shows the last four snapshots at equal spacing. Each change compares adjacent readings. Hover or focus to preview, then click or tap to pin a date.

Use verified `bibliography` fields for the journal, volume, issue, pages or article number, DOI and issue year. BibTeX preserves leading zeros in article numbers. `onlineYear` records earlier online publication and `scholarYear` retains the indexed year. `metadataVerified` protects checked fields during refresh. Record the source in `metadataSource`.

Verified journal and arXiv versions share one record. Store the preprint title, link, DOI, historical citations and `scholarTitleAliases` in `preprints`. Refresh matches known versions to that array. Readers can open both links and search by either title or identifier. The paper badge shows the journal count. A separately indexed preprint has its own current count on the arXiv link. The headline comes directly from Scholar. Unrelated preprints remain independent.

For a publicly readable profile, the manual GitHub workflow runs `node scripts/refresh-data.mjs` with optional OpenAlex metadata enrichment. A failed fetch reports a failed job and leaves the snapshot intact. Both modes preserve `siteData.news`.

Only expose a `code` link after matching the repository to that published paper. Record the check in `codeVerified` and `codeSource`.

`siteData.excludedPublications` records owner-requested exclusions by full title and DOI. These cover namesake authorship errors and the CSFO correction notice, which the owner chose to omit. They override Scholar indexing, old verified records and browser metadata enrichment. The original CSFO article remains listed. Remove corresponding news and visual stories when excluding a record.

## Accepted papers and visual introductions

The site uses `status: "accepted"` to show forthcoming papers in News and withhold outbound publication links. To mark a paper published, verify the proceedings record and update its status, venue, bibliography and public link. Update the matching story’s `publicationStatus` and presentation label, the News entry and the introduction’s announcement together. The current NeurIPS poster labels and short descriptions live in `renderNewsCards` in `assets/paper-explainer.js`.

Each `storyId` connects a record to `assets/paper-stories.js`. News and the desktop list use lazy-loaded previews. On phones the list keeps the **Paper framework** button and hides the thumbnail. The viewer and downloads use full-resolution figures. The viewer keeps the short method name above the image and the complete paper title below the research question and findings.

Walkthroughs open paused. Choose one of two to six steps or press Play. Reduced motion leaves manual stepping available. On narrow screens each step zooms to all its highlighted regions, including parallel branches. **Fit figure** restores the overview and **Focus step** returns to the highlighted area. Phase labels distinguish training, conversion and inference where applicable.

When adding a reviewed paper, keep the original figure and its preview together in the same change.

1. Save the lossless source image at `assets/paper-figures/<storyId>.webp` and a 560-pixel-wide WebP preview with the same aspect ratio in `assets/paper-figures/thumbs/` under the same filename. The static builder only generates HTML.
2. Record the dimensions, original figure number, alt text and published source in `figure`. Use `walkthroughFigure` for a separate original detail image when needed. Keep private manuscript PDFs outside the site.
3. Check the question, method, evaluation and scope against the full manuscript before setting `contentReview`. Map each step to normalized regions on the image used for that walkthrough. Keep page and section evidence in the private audit. Metadata refreshes do not generate explanations.

## Visitor atlas

The configured Cloudflare Worker and D1 database aggregate approximate city/region locations. No browser GPS request is made. A random browser token deduplicates visits for 30 minutes per place. Maps use rounded coordinates; VPNs and carrier routing affect the estimate. The app does not write raw IP addresses to D1. Counts estimate browser visits rather than exact people.

The map supports location details with each place’s latest recorded visit time, same-place aggregation, retry, explicit timeout/failure states and a labeled local cache of previously retrieved points. The place dropdown defaults to latest visit first, includes local dates and UTC offsets, and can switch to most visits without changing the selected map point. Missing times appear last and are labeled unavailable. These are each place’s latest records, not a history of individual visitors. See `workers/README.md` for the API, schema and deployment notes.

`assets/atlas-snapshot.js` contains an explicitly dated copy of real public aggregate data for offline resilience. Direct `file:` previews show this saved view and do not attempt cross-origin location/recording requests. HTTP previews and production still request live data; a failed connection retains a dated cache or saved view rather than clearing the map. Bundled fallback data is never saved as a fresh network response. Use the connected local preview below for current location and visit recording; the Worker retains its exact origin allowlist.

Visit times come from the API point’s `last_seen`, not `updatedAt` or the frontend refresh clock. The tooltip converts that UTC timestamp to the viewer’s local time, shows the UTC offset, and keeps the original ISO timestamp in a semantic `<time>` element. Old cached points without a valid timestamp show “Time unavailable”. This is a place-level latest visit, rather than a personal visit history.

The five most visited places remain quick buttons. A labeled native selector exposes every recorded place to keyboard and screen-reader users, including places outside that shortcut list.

The base map is derived from [Natural Earth 1:50m land](https://www.naturalearthdata.com/downloads/50m-physical-vectors/), a public-domain geographic dataset, projected consistently with the location markers.

## Motion and accessibility

The light and dark themes share the same motion controls. The introduction and research illustrations pause offscreen, on hidden tabs, under reduced motion and after 20 seconds of inactivity.

The background in `assets/page-atmosphere.js` and `assets/page-atmosphere.css` responds to the current section, with quieter motion around publications and the map. Decorative layers ignore input. References include [Motion Anything Waves](https://github.com/nexu-io/motion-anything/tree/main/recipes/web/waves), [React Bits Threads](https://reactbits.dev/backgrounds/threads) and [Codrops Morphing Background Shapes](https://github.com/codrops/MorphingBackgroundShapes).

`assets/page-navigation.js` manages keyboard focus, the mobile menu and the reading marker. `assets/page-rhythm.js` gives profile blocks, news, research and collaboration a single entrance, informed by [Motion’s stagger documentation](https://motion.dev/docs/stagger). Focus, Pause, reduced motion and hidden tabs settle these animations immediately. Search results appear without an entrance delay.

The Links canvas draws interactive pixel ribbons in the current theme, inspired by [TRAE](https://www.trae.ai/). It caps rendering at 2,200 particles and 24 fps on desktop, 650 particles and 18 fps on mobile. It stops offscreen, when hidden, paused or idle, and under reduced motion. The four profile links and collaboration shortcut work without Canvas or JavaScript.

The collaboration sketch connects three research interests to a shared question. Its checkboxes highlight the matching branches. The design draws on the small animated accents on [Wenbo Huang’s homepage](https://wenbohuang1002.github.io/). The sketch runs at up to 24 fps and sleeps offscreen, when hidden or idle. Pause and reduced motion keep a static image.

## Local preview and verification

After changing publication records or bibliography formatting, regenerate the archive and run the tests from the repository root. The builder reuses the browser’s exclusion and formatting rules and only rewrites the section between the `static-papers` comments in `index.html`. Keep this generated section in sync with the source data.

```sh
node scripts/build-publications.mjs
node --test scripts/*.test.mjs
```

For a connected preview, start the local server and open port 8765. With JavaScript disabled, the static list still shows titles, authors, venues and published DOI links.

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

The Worker tests use Node 24's built-in SQLite and do not contact production. For a clearly labeled, sample-data atlas demo, run `node scripts/preview-atlas.mjs` and open port 8766. Demo data is never injected into the normal site.

## Deployment

GitHub Actions rebuilds the static list before packaging `index.html` and `assets/` for Pages on pushes to `main` or `master`. The manual public-profile refresh workflow commits changed data and generated HTML together, then requests deployment. Worker code, tests and development files stay outside the Pages artifact.

Deploy the Worker separately from `workers/`. Apply schema migrations before publishing frontend changes that depend on them. Preserve the newest published snapshot when copying UI changes into the release checkout.
