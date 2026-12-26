// Build the readable archive in index.html. The interactive list replaces it on load.
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const index = new URL("../index.html", import.meta.url);
const html = readFileSync(index, "utf8");
const slot = /<!-- static-papers -->[\s\S]*?<!-- \/static-papers -->/;
if (!slot.test(html)) throw new Error("Missing static-papers markers in index.html");

// Reuse the site's exclusions, formatting and DOI rules without starting the UI.
const site = vm.createContext({ window: {}, document: { addEventListener() {} } });
for (const file of ["site-data.js", "site.js"]) {
  vm.runInContext(readFileSync(new URL("../assets/" + file, import.meta.url), "utf8"), site);
}
const { escapeAttr: escape, venueLineHtml, bibliographyDoi } = site;
const papers = vm.runInContext("state.publications", site);
const entries = papers.sort((a, b) => b.year - a.year).map(paper => {
  const id = paper.storyId ? ` id="paper-${escape(paper.storyId)}"` : "";
  const accepted = paper.status === "accepted";
  const doi = accepted ? "" : escape(bibliographyDoi(paper, paper.bibliography || {}));
  const link = doi ? ` · <a href="https://doi.org/${doi}">DOI ${doi}</a>` : "";
  const venue = venueLineHtml(paper);
  return `          <article class="publication-item"${id}>
            <div class="publication-main publication-copy">
              <h3>${escape(paper.title)}</h3>
              <p class="publication-authors">${escape(paper.authors)}</p>
              <p class="publication-meta">${venue}${link}</p>
            </div>
          </article>`;
});
const snapshot = site.window.siteData.profile.citationSnapshot.recordedAt;
const output = html.replace(/assets\/site-data\.js\?v=[\w-]+/, `assets/site-data.js?v=${snapshot}`).replace(slot, () =>
  `<!-- static-papers -->\n${entries.join("\n")}\n          <!-- /static-papers -->`
);
if (output !== html) writeFileSync(index, output);
console.log(`Built ${entries.length} static publication records.`);
