/* ============================================================
   Qi Teng — Academic Homepage
   Rendering, motion, and the living signal field.
   ============================================================ */

const ARROW_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>';
const COPY_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15" /></svg>';
const CHECK_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>';
const CITE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5h11A1.5 1.5 0 0 1 19 6.5v7a1.5 1.5 0 0 1-1.5 1.5H13l-3.6 3.3c-.3.3-.9.1-.9-.4v-2.9H6.5A1.5 1.5 0 0 1 5 13.5v-7A1.5 1.5 0 0 1 6.5 5Z" /><path d="M9 9.4h2.2M12.8 9.4H15" /></svg>';
const METRIC_ICONS = {
  Citations:
    '<svg class="metric-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5h11A1.5 1.5 0 0 1 19 6.5v7a1.5 1.5 0 0 1-1.5 1.5H13l-3.6 3.3c-.3.3-.9.1-.9-.4v-2.9H6.5A1.5 1.5 0 0 1 5 13.5v-7A1.5 1.5 0 0 1 6.5 5Z" /></svg>',
  "h-index":
    '<svg class="metric-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16" /><path d="M7.5 20v-5.5M12 20V9.5M16.5 20v-7.5" /></svg>',
  "i10-index":
    '<svg class="metric-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 4 7.5 20M16.5 4l-2 16M4 9h16.5M3.5 15h16.5" /></svg>'
};

const NEWS_ICONS = {
  paper:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7L19 8.5V20.5H7V3.5Z" /><path d="M13.5 3.5V9H19" /><path d="M9.8 13h4.4M9.8 16.2h4.4" /></svg>',
  award:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9.5" r="4.5" /><path d="m9.7 13.3-1.8 7.2 4.1-2.4 4.1 2.4-1.8-7.2" /></svg>',
  grant:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 8 4.5H4l8-4.5Z" /><path d="M5.6 11v6M9.9 11v6M14.1 11v6M18.4 11v6M4 20.5h16" /></svg>',
  talk:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9.5" y="3.5" width="5" height="9" rx="2.5" /><path d="M6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20M9 20h6" /></svg>',
  code:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4" /></svg>',
  service:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 5 6v5.5c0 4.3 2.8 7.4 7 9 4.2-1.6 7-4.7 7-9V6l-7-2.5Z" /><path d="m9 11.8 2.2 2.2 4-4.2" /></svg>',
  misc:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 4 2.1 4.9 5.4.4-4.1 3.5 1.2 5.2-4.6-2.7-4.6 2.7 1.2-5.2-4.1-3.5 5.4-.4L12 4Z" /></svg>'
};

const NEWS_TYPE_LABELS = {
  paper: "Paper",
  award: "Award",
  grant: "Grant",
  talk: "Talk",
  code: "Code",
  service: "Service",
  misc: "News"
};

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

/* ---------- title matching (Scholar whitelist) ---------- */

const normalizeTitle = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

function isExcludedPublication(publication, exclusions = window.siteData.excludedPublications || []) {
  const fullTitle = value => String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
  const doiKey = value => {
    const key = String(value || "").trim().toLowerCase()
      .replace(/^doi:\s*/, "")
      .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "")
      .replace(/[?#].*$/, "")
      .replace(/\/+$/, "");
    return /^10\.\d{4,9}\/\S+$/.test(key) ? key : "";
  };
  const title = fullTitle(publication?.title);
  const dois = [publication?.doi, publication?.link].map(doiKey).filter(Boolean);
  return (Array.isArray(exclusions) ? exclusions : []).some(exclusion => {
    const excludedTitle = fullTitle(exclusion?.title);
    const excludedDoi = doiKey(exclusion?.doi || exclusion?.link);
    return (title && excludedTitle && title === excludedTitle) ||
      (excludedDoi && dois.includes(excludedDoi));
  });
}


/* ---------- shared state ---------- */

const state = {
  publications: window.siteData.publications.filter(publication => !isExcludedPublication(publication))
};

let archiveApi = null;

/* ---------- rendering ---------- */

function renderContacts() {
  const container = document.getElementById("contact-strip");
  if (!container) return;

  container.replaceChildren(
    ...window.siteData.profile.contacts.map((contact) => {
      const row = document.createElement("div");
      row.className = "contact-row";

      const label = document.createElement("span");
      label.className = "contact-row-label";
      label.textContent = contact.label;
      row.appendChild(label);

      const link = document.createElement("a");
      link.className = "contact-row-value";
      link.href = "mailto:" + contact.value;
      link.textContent = contact.value;
      row.appendChild(link);

      if (contact.copyValue) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "contact-copy";
        button.dataset.copy = contact.copyValue;
        button.setAttribute("aria-label", `Copy ${contact.label}`);
        button.innerHTML = COPY_ICON;
        row.appendChild(button);
      }

      return row;
    })
  );
}

const metricNumber = new Intl.NumberFormat("en-US");

function renderMetrics() {
  const container = document.getElementById("metrics-grid");
  if (!container) return;

  const { metrics, citationHistory = [], citationSnapshot } = window.siteData.profile;
  const dates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const date = citationSnapshot.recordedAt;
  document.getElementById("metrics-source").textContent = "Google Scholar · " + dates.format(new Date(date));
  container.replaceChildren(
    ...metrics.map((metric) => {
      const article = document.createElement("article");
      article.className = "metric";

      const label = document.createElement("span");
      label.className = "metric-label";
      label.innerHTML = `${METRIC_ICONS[metric.label] || ""}<span></span>`;
      label.lastElementChild.textContent = metric.label;

      const value = document.createElement("strong");
      value.className = "metric-value";
      value.dataset.count = metric.value.replaceAll(",", "");
      value.textContent = metricNumber.format(value.dataset.count);
      article.replaceChildren(label, value);
      return article;
    })
  );
  if (citationHistory.length) {
    const citations = Number(metrics.find(m => m.label === "Citations").value.replaceAll(",", ""));
    renderCitationHistory([...citationHistory.slice(-3), { date, citations }], dates);
  }
}

// Equal-width columns represent individual captures, including decreases.
function renderCitationHistory(records, dates) {
  const plot = document.getElementById("history-plot");
  const change = document.getElementById("history-change");
  const totals = records.map(record => record.citations);
  const max = Math.max(...totals);
  const range = Math.max(1, max - Math.min(...totals));
  const points = records.map(({ citations }, i) => ({
    x: 100 * (i + .5) / records.length,
    y: 26 + 39 * (max - citations) / range
  }));
  const trace = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polyline vector-effect="non-scaling-stroke" points="${points.map(p => p.x + ',' + p.y).join(' ')}"/>
  </svg>`;
  const shortcut = document.querySelector(".hero-citations");
  const latest = dates.format(new Date(records.at(-1).date));
  shortcut.innerHTML = `${trace}<span><strong>${metricNumber.format(totals.at(-1))} citations</strong>
    <small>Scholar · ${latest}</small></span><span aria-hidden="true">↘</span>`;
  shortcut.hidden = false;
  plot.innerHTML = trace;
  const buttons = records.map(({ date, citations }, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.style.setProperty("--point", points[i].y + "%");
    const label = dates.format(new Date(date));
    const count = metricNumber.format(citations);
    button.setAttribute("aria-label", `${label}, ${count} citations`);
    button.innerHTML = `<strong>${count}</strong><time datetime="${date}">${label.slice(0, -5)}</time>`;
    button.addEventListener("pointerenter", () => show(i));
    button.addEventListener("focus", () => show(i));
    button.addEventListener("click", () => { selected = i; show(i); });
    plot.append(button);
    return button;
  });

  function show(i) {
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    const end = new Date(records[i].date);
    const delta = i ? totals[i] - totals[i - 1] : 0;
    const difference = i ? (delta > 0 ? "+" : "") + metricNumber.format(delta) : "Baseline";
    const period = i ? dates.formatRange(new Date(records[i - 1].date), end) : dates.format(end);
    change.innerHTML = `<strong>${difference}</strong> ${period}`;
  }
  let selected = records.length - 1;
  document.querySelector(".history-flight").addEventListener("click", () => {
    selected = (selected + 1) % records.length;
    show(selected);
  });
  plot.addEventListener("pointerleave", () => show(selected));
  plot.addEventListener("focusout", () => show(selected));
  plot.parentElement.hidden = false;
  show(selected);
}

function setupJournalFilters() {
  const filters = document.querySelector(".service-filters");
  if (!filters) return;
  const journals = document.querySelectorAll(".service-journal-list li");
  const buttons = filters.querySelectorAll("button");
  filters.querySelector('[data-group="all"]').append(` ${journals.length}`);

  function show(group) {
    for (const button of buttons) button.setAttribute("aria-pressed", button.dataset.group === group);
    for (const journal of journals) {
      journal.hidden = group === "selected" ? !journal.hasAttribute("data-selected") :
        group !== "all" && journal.dataset.field !== group;
    }
  }
  for (const button of buttons) button.addEventListener("click", () => show(button.dataset.group));
  show("selected");
  filters.hidden = false;
}

/* ---------- BibTeX citation ---------- */

const BIBTEX_TYPES = {
  "Journal article": "article",
  Article: "article",
  Review: "article",
  Preprint: "misc",
  "Conference paper": "inproceedings",
  "Book chapter": "incollection",
  Correction: "misc",
  Letter: "misc",
  Editorial: "misc"
};

const BIBTEX_STOPWORDS = new Set([
  "with", "from", "using", "based", "that", "this", "for", "and", "the"
]);

function bibtexText(value) {
  const escapes = {"\\":"\\textbackslash{}", "{":"\\{", "}":"\\}", "&":"\\&", "%":"\\%", "#":"\\#", "_":"\\_", "$":"\\$", "~":"\\textasciitilde{}", "^":"\\textasciicircum{}"};
  return String(value ?? "").replace(/[\\{}&%#_$~^]/g, char => escapes[char]).replace(/\s+/g, " ").trim();
}

function legacyBibliography(publication) {
  let journal = String(publication.venue || "").trim();
  const year = journal.match(/(?:,\s*|\s*·\s*)(\d{4})$/);
  if (year) journal = journal.slice(0, year.index).trim();
  const suffix = journal.match(/^(.*?)\s+(?:Vol\.\s*)?(\d+)(?=\s*(?:\(|,|$))([\s\S]*)$/i);
  const result = { journal, year: publication.year };
  // Numeric/punctuation-only suffixes can be separated even when Scholar
  // truncates an issue. Never infer missing digits from an ellipsis.
  if (suffix && /^[\d\s,().:;\u2010-\u2015\-…]*$/.test(suffix[3])) {
    result.journal = suffix[1].trim();
    result.volume = suffix[2];
    const number = suffix[3].match(/^\s*\(\s*([\d\u2010-\u2015-]+)\s*\)/);
    if (number) result.number = number[1];
    const pages = suffix[3].match(/(?:^|[,;\s])(\d+\s*[\u2010-\u2015-]+\s*\d+)\s*$/);
    if (pages) result.pages = pages[1];
  }
  return result;
}

function bibliographyDoi(publication, bibliography) {
  const value = String(bibliography.doi || publication.doi || publication.link || "")
    .trim().replace(/^doi:\s*/i, "").replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/[?#].*$/, "");
  return /^10\.\d{4,9}\/[^\s{}]+$/.test(value) ? value : "";
}

function bibtexFor(publication) {
  if (publication.status === "accepted") {
    const slug = publication.storyId || "paper";
    return `@unpublished{teng${publication.year}${slug}, title={${bibtexText(publication.title)}}, author={${bibtexText(String(publication.authors || "").split(",").map(s=>s.trim()).join(" and "))}}, note={Accepted at NeurIPS ${publication.year} (Poster); proceedings forthcoming}}`;
  }
  const authors = String(publication.authors || "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => {
      const parts = name.split(/\s+/);
      const last = parts.pop();
      return parts.length ? `${last}, ${parts.join(" ")}` : last;
    })
    .join(" and ");

  const firstAuthor = String(publication.authors || "work").split(",")[0];
  const lastName = (firstAuthor.trim().split(/\s+/).pop() || "work").toLowerCase().replace(/[^a-z0-9]/g, "") || "work";
  const titleWord =
    String(publication.title || "")
      .toLowerCase()
      .replace(/[^a-z\s]/g, " ")
      .split(/\s+/)
      .find((word) => word.length > 3 && !BIBTEX_STOPWORDS.has(word)) || "paper";
  const bibliography = { ...legacyBibliography(publication), ...publication.bibliography };
  const year = bibliography.year || publication.year;
  const key = `${lastName}${year || ""}${titleWord}`;
  const venue = bibliography.journal;
  const doi = bibliographyDoi(publication, bibliography);
  const entryType = BIBTEX_TYPES[publication.type] || "misc";
  const venueField =
    entryType === "article"
      ? `journal={${bibtexText(venue)}}`
      : entryType === "inproceedings"
        ? `booktitle={${bibtexText(venue)}}`
        : `howpublished={${bibtexText(venue)}}`;

  const fields = [
    `title={${bibtexText(publication.title)}}`,
    authors && `author={${bibtexText(authors)}}`,
    venue && venueField,
    year && `year={${year}}`,
    bibliography.volume && `volume={${bibtexText(bibliography.volume)}}`,
    bibliography.number && `number={${bibtexText(bibliography.number)}}`,
    bibliography.articleNumber
      ? `eid={${bibtexText(bibliography.articleNumber)}}`
      : bibliography.pages && `pages={${bibtexText(String(bibliography.pages).replace(/\s*[\u2010-\u2015-]+\s*/g, "--"))}}`,
    doi && `doi={${doi}}`
  ].filter(Boolean);

  return `@${entryType}{${key}, ${fields.join(", ")}}`;
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function venueLine(publication) {
  const venue = publication.venue || "";
  const details = publication.details || "";
  if (publication.status === "accepted") return [venue, details].filter(Boolean).join(" · ");
  // Scholar's venue often already includes the full bibliographic line.
  const line = publication.year && new RegExp(`(?:,|\\s)${publication.year}$`).test(venue.trim())
    ? venue : venue && details && details.includes(venue)
      ? details : [venue, details].filter(Boolean).join(" · ");
  const canonicalYear = publication.bibliography?.year || publication.year;
  const onlineYear = publication.onlineYear;
  return onlineYear && String(onlineYear) !== String(canonicalYear)
    ? [line, `First online ${onlineYear}`].filter(Boolean).join(" · ") : line;
}

function venueLineHtml(publication) {
  const journal = publication.bibliography?.journal || publication.venue || "";
  const line = venueLine(publication);
  if (journal && line.startsWith(journal)) return `<em>${escapeAttr(journal)}</em>${escapeAttr(line.slice(journal.length))}`;
  return escapeAttr(line);
}

function createPaperLinks(publication, extraClass) {
  const links = [];
  if (window.paperExplainer) links.push(window.paperExplainer.buttons(publication, extraClass));
  if (publication.status === "accepted") return links.join("");
  const scholarSearch = new URL("https://scholar.google.com/scholar");
  scholarSearch.searchParams.set("q", publication.title);
  if (publication.link) {
    links.push(
      `<a class="paper-link ${extraClass}" href="${escapeAttr(publication.link)}" target="_blank" rel="noreferrer" aria-label="${escapeAttr(publication.linkLabel)} for ${escapeAttr(publication.title)}">${escapeAttr(publication.linkLabel)}${ARROW_ICON}</a>`
    );
  }
  for (const version of publication.preprints || []) {
    if (!/^https:\/\/arxiv\.org\/abs\/\d{4}\.\d{4,5}(?:v\d+)?$/.test(version.link || "")) continue;
    const current = version.citationsUpdatedAt === window.siteData.profile.updatedAt && Number.isFinite(version.citations);
    const count = current ? ` · ${citationLabel(version)}` : "";
    links.push(
      `<a class="paper-link ${extraClass}" href="${escapeAttr(version.link)}" target="_blank" rel="noreferrer" aria-label="arXiv preprint for ${escapeAttr(publication.title)}${count}">arXiv${count}${ARROW_ICON}</a>`
    );
  }
  if (publication.codeVerified && /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/.test(publication.code || "")) {
    links.push(
      `<a class="paper-link ${extraClass}" href="${escapeAttr(publication.code)}" target="_blank" rel="noreferrer" aria-label="Code repository for ${escapeAttr(publication.title)}">Code${ARROW_ICON}</a>`
    );
  }
  links.push(
    `<span class="paper-references">
      <a class="paper-link ${extraClass}" href="${scholarSearch.toString()}" target="_blank" rel="noreferrer" aria-label="Scholar search for ${escapeAttr(publication.title)}">Scholar${ARROW_ICON}</a>
      <button type="button" class="paper-link cite-btn ${extraClass}" data-copy="${escapeAttr(bibtexFor(publication))}" aria-label="Cite ${escapeAttr(publication.title)} (copy BibTeX)">Cite${CITE_ICON}</button>
    </span>`
  );
  return links.join("");
}

function publicationPreview(publication) {
  const explainer = window.paperExplainer;
  const story = explainer?.find(publication);
  if (!explainer?.hasFigure(story)) return "";
  return `<figure class="publication-preview-wrap">
    <button class="publication-preview" type="button" data-story="${escapeAttr(story.id)}" data-mode="abstract" aria-label="View paper framework for ${escapeAttr(story.shortName)}">
      <span class="publication-preview-topline"><span>Original paper figure</span><span class="publication-preview-open">View framework${ARROW_ICON}</span></span>
      ${explainer.figureMarkup(story, {thumbnail:true})}
    </button>
  </figure>`;
}

function citationLabel(publication) {
  if (publication.status === "accepted") return "Accepted · Forthcoming";
  if (!Number.isFinite(publication.citations)) return "Citations unavailable";
  const date = publication.citationsUpdatedAt;
  const older = date && date !== window.siteData.profile?.updatedAt;
  return `Cited by ${publication.citations}${older ? ` · ${date}` : ""}`;
}

// Editorial order follows research questions. Citation order is a separate view.
const selectedQuestions = {
  psdnet: "How can a model recognize an action from just a fragment of it?",
  rephar: "Can a multi-branch model run as a single branch on a device?",
  "local-loss-cnn": "Can each layer learn without waiting for the final layer?",
  danhar: "Which moments and feature channels matter for recognizing an activity?",
  mirage: "Should every node agree equally strongly across graph views?"
};

const readingQuestions = {
  ...selectedQuestions,
  "lego-cnn": "Can a network reuse small filters to save space on a wearable?",
  "triple-attention": "What changes when a model looks at time, sensors and features together?",
  "channel-selectivity": "Does every filter need to listen to every input channel?",
  "multistep-cldnn": "Can a short sequence of observations reveal how a system moves?",
  "dual-decoupling-attention": "Can a model learn when and where to look, one layer at a time?",
  "blockwise-resnet": "How much training memory can we save by learning one block at a time?",
  "large-receptive-field": "Should a filter look across time the same way it looks across sensors?",
  csfo: "How can a model give rare activities a fairer chance?",
  "attention-multistep-dynamics": "Which observations help us recover the equations behind a signal?",
  dswd: "Can a model recognize rare activities and still run efficiently on a wearable?"
};

// Short journal names use the same venue filter as a typed full title.
const venueAliases = new Map([
  ["ieee jbhi", "IEEE Journal of Biomedical and Health Informatics"],
  ["ieee tetci", "IEEE Transactions on Emerging Topics in Computational Intelligence"],
  ["ieee tim", "IEEE Transactions on Instrumentation and Measurement"],
  ["hcis", "Human-centric Computing and Information Sciences"]
]);

const publicationVenue = paper => paper.bibliography?.journal || paper.venue;

function normalizePaperSearch(text) {
  return text.normalize("NFKC").toLowerCase().replace(/\b([a-z])\.(?=\s)/g, "$1")
    .replace(/[‐‑–—-]/g, " ").replace(/\s+/g, " ").trim();
}

function publicationSearchText(publication) {
  const story = window.paperExplainer?.find(publication);
  const versions = (publication.preprints || []).flatMap(version => [
    "arXiv", version.title, version.link, version.doi, ...(version.scholarTitleAliases || [])
  ]);
  const profile = window.siteData.profile;
  return normalizePaperSearch([
    publication.title, publication.authors, profile.name, profile.nativeName, publication.venue,
    publication.link, publication.bibliography?.doi, publication.doi, ...versions,
    story?.shortName, story?.summary, story?.problem, story?.takeaway,
    readingQuestions[publication.storyId], /activity recognition/i.test(publication.title) && "HAR"
  ].filter(Boolean).join(" "));
}

function archivePapers(publications, view, query, year) {
  if (view === "selected" && !query && !year) {
    return Object.keys(selectedQuestions).map(id => publications.find(p => p.storyId === id)).filter(Boolean);
  }
  const phrase = normalizePaperSearch(query);
  const venue = venueAliases.get(phrase) || (phrase && publications.map(publicationVenue)
    .find(name => normalizePaperSearch(name) === phrase));
  const exactMethod = phrase && window.paperStories?.find(story => normalizePaperSearch(story.shortName) === phrase);
  const terms = /^[a-z] [a-z]+$/.test(phrase) ? [phrase] : phrase.split(" ");
  const count = paper => Number.isFinite(paper.citations) ? paper.citations : -1;
  return publications.filter(paper => {
    if (year && String(paper.year) !== year) return false;
    if (!query) return true;
    if (venue) return publicationVenue(paper) === venue;
    if (exactMethod) return paper.storyId === exactMethod.id;
    const text = publicationSearchText(paper);
    return terms.every(term => text.includes(term));
  }).sort((left, right) => view === "citations"
    ? count(right) - count(left) || right.year - left.year
    : right.year - left.year || count(right) - count(left));
}

function setupArchive() {
  const list = document.getElementById("publication-list");
  const controls = document.getElementById("archive-controls");
  if (!list || !controls) return;
  const views = controls.querySelectorAll("[data-view]");
  const year = document.getElementById("publication-year");
  const search = document.getElementById("publication-search");
  const empty = document.getElementById("archive-empty");
  const count = document.getElementById("archive-count");
  const reset = document.getElementById("archive-reset");
  const canonical = document.querySelector('link[rel="canonical"]').href;
  let view = "selected";

  const layouts = controls.querySelectorAll("[data-layout]");
  layouts.forEach(button => button.addEventListener("click", () => {
    list.dataset.layout = button.dataset.layout;
    layouts.forEach(option => option.setAttribute("aria-pressed", String(option === button)));
  }));

  // Each spine represents one entry in this archive, including accepted papers.
  const shelf = document.createElement("nav");
  shelf.className = "paper-shelf";
  shelf.setAttribute("aria-label", "Browse papers by year");
  shelf.innerHTML = '<span class="metric-label">Papers by year</span>';
  const years = [...new Set(state.publications.map(p => p.year))].sort((a, b) => a - b);
  for (const y of years) {
    year.add(new Option(y, y), 1);
    const n = state.publications.filter(p => p.year === y).length;
    const link = document.createElement("a");
    link.href = "#publications";
    link.setAttribute("aria-label", y + " · " + n + (n === 1 ? " paper" : " papers"));
    link.innerHTML = '<span aria-hidden="true"></span>'.repeat(n) + y;
    link.addEventListener("click", () => {
      year.value = y;
      search.value = "";
      changeView("recent");
    });
    shelf.append(link);
  }
  document.getElementById("metrics-grid").append(shelf);

  // Draw without replacement from the visible results, without changing filters.
  const picker = controls.querySelector(".paper-picker");
  const slip = document.getElementById("reading-pick");
  const another = slip.querySelector(".pick-next");
  const question = slip.querySelector(".pick-link");
  let choices, remaining;
  function pick() {
    const previous = question.hash;
    if (!remaining.length) remaining = [...choices];
    let index = Math.floor(Math.random() * remaining.length);
    if (remaining.length > 1 && previous === "#paper-" + remaining[index].storyId) {
      index = (index + 1) % remaining.length;
    }
    const [paper] = remaining.splice(index, 1);
    const name = window.paperExplainer?.find(paper)?.shortName || publicationVenue(paper);
    slip.querySelector(".pick-label").textContent = `Cat’s pick · ${name} · ${paper.year}`;
    question.textContent = readingQuestions[paper.storyId] || paper.title;
    question.href = "#paper-" + paper.storyId;
    slip.hidden = false;
    picker.setAttribute("aria-expanded", "true");
  }
  function closePick() {
    slip.hidden = true;
    picker.setAttribute("aria-expanded", "false");
  }
  picker.addEventListener("click", () => {
    if (!slip.hidden) return closePick();
    pick();
    if (picker.matches(":focus-visible")) question.focus({preventScroll:true});
    slip.scrollIntoView({block:"nearest"});
  });
  another.addEventListener("click", pick);
  slip.querySelector(".pick-close").addEventListener("click", () => {
    closePick();
    picker.focus({preventScroll:true});
  });
  controls.addEventListener("keydown", event => {
    if (event.key === "Escape" && !slip.hidden && (slip.contains(event.target) || event.target === picker)) {
      closePick();
      picker.focus();
    }
  });

  function renderList() {
    const query = search.value.trim();
    const filtered = Boolean(query || year.value);
    const mode = view === "selected" && filtered ? "recent" : view;
    const papers = archivePapers(state.publications, mode, query, year.value);
    const highest = mode === "citations" && papers[0]?.citations;
    views.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.view === mode)));

    list.replaceChildren(...papers.map(paper => {
      const item = document.createElement("article");
      item.className = "publication-item";
      if (paper.storyId) item.id = `paper-${paper.storyId}`;
      const shortName = window.paperExplainer?.find(paper)?.shortName;
      const question = mode === "selected" && selectedQuestions[paper.storyId];
      item.innerHTML = `
        <div class="publication-main paper-row">
          ${publicationPreview(paper)}
          <div class="publication-copy">
            <div class="publication-heading">
              ${shortName ? `<button class="paper-permalink" type="button" title="Copy paper link"
                aria-label="Copy link to ${escapeAttr(shortName)}" data-copy="${new URL("#" + item.id, canonical).href}">
                <strong>${escapeAttr(shortName)}</strong>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 15 6-6m-5-2 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3"/></svg>
              </button>` : ""}
              ${question ? `<span>${escapeAttr(question)}</span>` : ""}
              ${paper.status !== "accepted" ? `<span class="cited-chip">${citationLabel(paper)}</span>` : ""}
            </div>
            <div class="publication-details">
              <h3>${escapeAttr(paper.title)}</h3>
              <div class="publication-byline">
                <p class="publication-authors">${escapeAttr(paper.authors).replace(/\bQ\.? Teng\b/g, "<strong>$&</strong>")}</p>
                <p class="publication-meta">${venueLineHtml(paper)}</p>
              </div>
            </div>
            <div class="publication-links">${createPaperLinks(paper, "")}</div>
          </div>
        </div>
      `;
      if (highest && paper.citations != null && paper.status !== "accepted") {
        const chip = item.querySelector(".cited-chip");
        chip.classList.add("has-comparison");
        chip.style.setProperty("--share", 100 * paper.citations / highest + "%");
        chip.title = "Relative to the most cited paper in these results (" + highest + " citations)";
      }
      return item;
    }));

    // A filter can remove the linked paper. Back from a figure must not reset the filter.
    const anchor = location.hash.slice(1);
    if (!controls.hidden && anchor.startsWith("paper-") && !document.getElementById(anchor)) {
      history.replaceState(history.state, "", "#publications");
    }
    closePick();
    choices = papers;
    remaining = [];
    picker.hidden = !papers.length;
    another.hidden = papers.length === 1;
    empty.hidden = papers.length > 0;
    const total = state.publications.length;
    count.textContent = `${papers.length === total ? total : papers.length + " of " + total} papers` +
      (mode === "citations" ? ` · Google Scholar · ${window.siteData.profile.updatedAt}` : "");
    reset.hidden = !filtered && view === "selected";
  }

  function changeView(next) {
    view = next;
    if (view === "selected") search.value = year.value = "";
    renderList();
  }
  const toggle = document.getElementById("venue-toggle");
  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    toggle.ariaExpanded = String(toggle.ariaExpanded !== "true");
  });
  for (const link of document.querySelectorAll("#venue-list a")) {
    const label = link.textContent;
    const venue = venueAliases.get(normalizePaperSearch(label)) || label;
    const papers = state.publications.filter(paper => publicationVenue(paper) === venue);
    const description = venue + " · " + papers.length + (papers.length === 1 ? " paper" : " papers");
    link.title = description;
    link.setAttribute("aria-label", label === venue ? description : label + " · " + description);
    const total = document.createElement("span");
    total.textContent = `\u00a0(${papers.length})`;
    link.append(total);
    link.addEventListener("click", () => {
      year.value = "";
      search.value = label;
      changeView("recent");
    });
  }
  views.forEach(button => button.addEventListener("click", () => changeView(button.dataset.view)));
  const cited = document.getElementById("cited-papers");
  cited.hidden = false;
  cited.addEventListener("click", () => {
    search.value = year.value = "";
    changeView("citations");
  });
  reset.addEventListener("click", () => {
    changeView("selected");
    search.focus();
  });
  document.getElementById("archive-show-all").addEventListener("click", () => {
    search.value = year.value = "";
    changeView("recent");
    search.focus();
  });
  year.addEventListener("change", renderList);
  search.addEventListener("input", renderList);
  search.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      search.value = "";
      renderList();
      search.blur();
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    if (document.querySelector("dialog[open]") || event.target.closest("input,textarea,select,[contenteditable]")) return;
    event.preventDefault();
    search.focus();
  });

  function revealLinkedPaper(event) {
    const id = window.location.hash.slice(1);
    if (!id.startsWith("paper-") || !state.publications.some(p => p.storyId === id.slice(6))) return;
    // Native navigation and Back already position mounted entries.
    if (event && document.getElementById(id)) return;
    if (!document.getElementById(id)) {
      search.value = year.value = "";
      changeView("recent");
    }
    document.getElementById(id).scrollIntoView({block: "start"});
  }
  renderList();
  controls.hidden = false;
  revealLinkedPaper();
  window.addEventListener("hashchange", revealLinkedPaper);
  return { refresh: renderList };
}

/* ---------- news timeline ---------- */

function formatNewsDate(raw) {
  const parts = String(raw || "").split("-");
  const year = parts[0] || "";
  const month = parts[1] ? MONTH_NAMES[Number(parts[1]) - 1] || "" : "";
  const day = parts[2] ? String(Number(parts[2])) : "";
  if (month && day) return `${day} ${month} ${year}`;
  if (month) return `${month} ${year}`;
  return year;
}

function isFreshNews(raw) {
  const [year, month = 1] = String(raw || "").split("-").map(Number);
  if (!Number.isFinite(year) || !year) return false;
  const now = new Date();
  const itemIndex = year * 12 + (month || 1);
  const nowIndex = now.getFullYear() * 12 + (now.getMonth() + 1);
  return nowIndex >= itemIndex && nowIndex - itemIndex <= 4;
}

function renderNews() {
  const list = document.getElementById("news-timeline");
  if (!list) return;

  const items = (window.siteData.news || []).filter(item => item.status !== "accepted").sort((a, b) =>
    String(b.date).localeCompare(String(a.date))
  );

  const hasAcceptedPapers = (window.siteData.publications || []).some(publication => publication.status === "accepted");
  const section = document.getElementById("news");
  const navLink = document.querySelector('[data-nav="news"]');
  const history = list.closest(".news-history");
  const hasResearchNote = Boolean(document.getElementById("research-note"));
  const isEmpty = !items.length && !hasAcceptedPapers && !hasResearchNote;
  if (section) section.hidden = isEmpty;
  if (navLink) navLink.hidden = isEmpty;
  if (history) history.hidden = !items.length;

  if (!items.length) {
    list.replaceChildren();
    return;
  }

  const range = document.getElementById("news-years");
  if (range) {
    const first = String(items.at(-1).date).slice(0, 4);
    const last = String(items[0].date).slice(0, 4);
    range.textContent = first === last ? first : first + "–" + last;
  }
  list.replaceChildren(
    ...items.map((item, index) => {
      const li = document.createElement("li");
      li.className = "news-item";
      li.style.setProperty("--d", `${Math.min(index, 8) * 70}ms`);

      const type = NEWS_ICONS[item.type] ? item.type : "misc";
      const dateLabel = formatNewsDate(item.date);
      const venue = item.venue
        ? ` <em class="news-venue">${item.venue}</em>.`
        : "";
      const link = item.link
        ? `<a class="news-link" href="${item.link}" target="_blank" rel="noreferrer">${item.linkLabel || "Details"}${ARROW_ICON}</a>`
        : "";

      li.innerHTML = `
        <span class="news-date">${dateLabel}</span>
        <span class="news-node" aria-hidden="true">${NEWS_ICONS[type]}</span>
        <div class="news-body">
          <p>${item.text}${venue}</p>
          <div class="news-meta">
            <span class="news-date-inline">${dateLabel}</span>
            <span class="news-type">${NEWS_TYPE_LABELS[type]}</span>
            ${isFreshNews(item.date) ? '<span class="news-fresh">Fresh</span>' : ""}
            ${link}
          </div>
        </div>
      `;
      return li;
    })
  );
}

/* ---------- live publications (OpenAlex) ---------- */

function mapOpenAlexWork(work) {
  const source = work.primary_location && work.primary_location.source;
  const biblio = work.biblio || {};
  const detailsParts = [];
  if (biblio.volume) detailsParts.push(`Vol. ${biblio.volume}`);
  if (biblio.issue) detailsParts.push(`No. ${biblio.issue}`);
  if (biblio.first_page && biblio.last_page) {
    detailsParts.push(`${biblio.first_page}-${biblio.last_page}`);
  }

  const typeMap = {
    "journal-article": "Journal article",
    preprint: "Preprint",
    "proceedings-article": "Conference paper",
    "book-chapter": "Book chapter",
    review: "Review",
    letter: "Letter",
    editorial: "Editorial",
    correction: "Correction"
  };

  return {
    title: work.display_name,
    authors: (work.authorships || [])
      .map((authorship) => authorship.author && authorship.author.display_name)
      .filter(Boolean)
      .join(", "),
    venue: (source && source.display_name) || "Preprint",
    details:
      detailsParts.join(", ") || work.publication_date || String(work.publication_year),
    year: work.publication_year,
    citations: work.cited_by_count || 0,
    link:
      work.doi ||
      (work.primary_location && work.primary_location.landing_page_url) ||
      work.id,
    linkLabel: work.doi ? "DOI" : "Link",
    selected: false,
    type: typeMap[work.type] || "Article",
    doi: work.doi || ""
  };
}

// Owner exclusions override indexing; enrichment preserves other saved papers and citation counts.
function mergePublicationMetadata(snapshot, works) {
  const doiKey = value => String(value || "").replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").toLowerCase();
  const byDoi = new Map(works.filter(w=>w.doi).map(w=>[doiKey(w.doi),w]));
  const uniqueTitle = title => {
    const key=normalizeTitle(title);
    const matches=works.filter(w=>normalizeTitle(w.title)===key);
    return matches.length===1 && snapshot.filter(p=>normalizeTitle(p.title)===key).length===1 ? matches[0] : null;
  };
  return snapshot.filter(publication=>!isExcludedPublication(publication)).map(publication=>{
    if (publication.status === "accepted" || publication.metadataVerified) return {...publication};
    const hasDoi=/doi\.org\//i.test(publication.link || "");
    const match=hasDoi ? byDoi.get(doiKey(publication.link)) : uniqueTitle(publication.title);
    if (!match) return {...publication};
    return {...publication,
      venue: match.venue && match.venue!=="Preprint" ? match.venue : publication.venue,
      details: match.details || publication.details,
      link: publication.link || match.link,
      linkLabel: publication.linkLabel || match.linkLabel
    };
  });
}

/* ---------- publication metadata ---------- */

function updateDataStamp(info = {}) {
  const stamp = document.getElementById("data-stamp");
  if (!stamp) return;
  const snapshot = window.siteData.profile.updatedAt;
  const supplied = window.siteData.profile.citationSnapshot?.capture === "owner-provided";
  stamp.textContent = `Citations: Google Scholar${snapshot ? ` · snapshot ${snapshot}` : " · saved snapshot"}${supplied ? " · Provided by profile owner" : ""}${info.live ? " · Publication details updated from OpenAlex" : ""}`;
}

async function setupLivePublications() {
  const badge = document.getElementById("publications-live");
  updateDataStamp();
  if (state.publications.every(p => p.status === "accepted" || p.metadataVerified)) return;
  // Keep the local archive immediately usable; metadata lookup is optional.
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),8000);
  try {
    const orcid = window.siteData.profile.orcidId;
    const mailto = encodeURIComponent(window.siteData.profile.email);
    const authorResponse = await fetch(
      `https://api.openalex.org/authors/https://orcid.org/${orcid}?mailto=${mailto}`,
      {signal:controller.signal}
    );
    if (!authorResponse.ok) throw new Error("OpenAlex author lookup failed");
    const author = await authorResponse.json();
    const worksResponse = await fetch(
      `https://api.openalex.org/works?filter=author.id:${encodeURIComponent(author.id)}&per-page=200&sort=publication_date:desc&mailto=${mailto}`,
      {signal:controller.signal}
    );
    if (!worksResponse.ok) throw new Error("OpenAlex works lookup failed");
    const worksData = await worksResponse.json();
    const works=(worksData.results || []).map(mapOpenAlexWork).filter(w=>w.title && Number.isFinite(w.year));
    if (!works.length) throw new Error("No metadata returned");
    const merged = mergePublicationMetadata(state.publications, works);
    const changed = merged.some((paper, i) =>
      ["venue", "details", "link", "linkLabel"].some(field => paper[field] !== state.publications[i][field])
    );
    if (!changed) return;
    state.publications = merged;
    if (archiveApi) archiveApi.refresh();
    if (badge) {badge.hidden=false;badge.textContent="Publication details updated";}
    updateDataStamp({live:true});
  } catch {
    updateDataStamp();
  } finally {clearTimeout(timeout);}
}

/* ---------- copy buttons ---------- */

function setupCopyButtons() {
  const feedback=document.getElementById("copy-feedback");
  let feedbackTimer;
  document.addEventListener("click", async (event) => {
    const button=event.target.closest("[data-copy]");
    if (!button || button.disabled) return;
    button.disabled=true;
    const original=button.innerHTML, label=button.getAttribute("aria-label");
    try {
      await navigator.clipboard.writeText(button.dataset.copy || "");
      button.classList.add("is-copied");
      const icon=button.querySelector("svg");
      if(icon)icon.outerHTML=CHECK_ICON;
      button.setAttribute("aria-label","Copied to clipboard");
      if(feedback) {
        clearTimeout(feedbackTimer);feedback.textContent="Copied to clipboard.";feedback.classList.add("is-visible");
        feedbackTimer=setTimeout(()=>feedback.classList.remove("is-visible"),2200);
      }
    } catch {
      const dialog=document.getElementById("copy-dialog"), field=document.getElementById("copy-text");
      if(dialog && field) {field.value=button.dataset.copy || "";dialog.showModal();field.focus();field.select();}
    } finally {
      setTimeout(()=>{
        button.disabled=false;button.classList.remove("is-copied");button.innerHTML=original;
        if(label)button.setAttribute("aria-label",label);
      },1400);
    }
  });
}

/* ---------- theme ---------- */

function setupThemeToggle() {
  const button = document.getElementById("theme-toggle");
  if (!button) return;
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  function syncThemeUI(theme) {
    if (meta) meta.content = theme === "dark" ? "#101721" : "#f4f1e9";
    button.title = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    button.setAttribute("aria-label", button.title);
  }
  syncThemeUI(root.dataset.theme);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motionAllowed = () => !reduced.matches && root.dataset.motionPaused !== "true" && !document.hidden;
  let activeTransition = null;
  const settleMotion = () => {
    if (!motionAllowed()) activeTransition?.skipTransition();
  };
  document.addEventListener("qt-motionchange", settleMotion);
  document.addEventListener("visibilitychange", settleMotion);
  if (reduced.addEventListener) reduced.addEventListener("change", settleMotion);
  else reduced.addListener?.(settleMotion);

  button.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";

    const apply = (crossfade) => {
      if (crossfade) root.classList.add("is-theming");
      root.dataset.theme = next;
      try {
        localStorage.setItem("qt-theme", next);
      } catch (error) {}
      syncThemeUI(next);
      document.dispatchEvent(new CustomEvent("qt-themechange"));
      if (crossfade) {
        window.setTimeout(() => root.classList.remove("is-theming"), 480);
      }
    };

    const animate = motionAllowed();
    const canSweep = animate && typeof document.startViewTransition === "function";

    if (!canSweep) {
      apply(animate);
      return;
    }

    /* Circular reveal that grows out of the toggle itself — the new
       theme sweeps across the page like a signal crossing the field. */
    const rect = button.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    const radius = Math.ceil(
      Math.hypot(
        Math.max(originX, window.innerWidth - originX),
        Math.max(originY, window.innerHeight - originY)
      )
    );
    root.style.setProperty("--sx", `${originX.toFixed(1)}px`);
    root.style.setProperty("--sy", `${originY.toFixed(1)}px`);
    root.style.setProperty("--sr", `${radius}px`);
    root.classList.add("fx-sweep");

    const transition = document.startViewTransition(() => apply(false));
    activeTransition = transition;
    const settle = () => {
      if (activeTransition !== transition) return;
      activeTransition = null;
      root.classList.remove("fx-sweep");
    };
    transition.finished.then(settle, settle);
    transition.ready.catch(() => {
      if (activeTransition !== transition) return;
      /* the browser declined to animate (hidden tab, size change, …):
         fall back to the ordinary crossfade instead of a hard cut */
      if (motionAllowed()) {
        root.classList.add("is-theming");
        window.setTimeout(() => root.classList.remove("is-theming"), 480);
      }
      settle();
    });
  });
}

/* ---------- chrome: progress, header, nav, reveal ---------- */

function setupChrome() {
  const header = document.getElementById("site-header");
  const progress = document.getElementById("scroll-progress");
  let ticking = false;

  function update() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) {
      progress.style.width = `${max > 0 ? (scrollTop / max) * 100 : 0}%`;
    }
    if (header) {
      header.classList.toggle("is-scrolled", scrollTop > 8);
    }
    ticking = false;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  update();
}

function setupRevealObserver() {
  const targets = document.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window)) {
    targets.forEach((target) => target.classList.add("is-visible"));
    return;
  }

  let observer;
  try {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      // Reveal even when the archive is taller than the viewport.
      { threshold: 0 }
    );
    targets.forEach((target) => observer.observe(target));
    // Static content stays visible until observation is successfully set up.
    targets.forEach((target) => target.classList.add("is-reveal-ready"));
  } catch {
    observer?.disconnect();
    targets.forEach((target) => {
      target.classList.remove("is-reveal-ready");
      target.classList.add("is-visible");
    });
  }
}

function setupActiveNav() {
  const links = Array.from(document.querySelectorAll("[data-nav]"));
  if (!links.length) return;

  const byId = new Map(
    links.map((link) => [link.getAttribute("href").slice(1), link])
  );

  function setActive(id) {
    links.forEach((link) => {
      const active = byId.get(id) === link;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }
  function syncHash() {
    setActive(window.location.hash.slice(1));
  }
  syncHash();
  window.addEventListener("hashchange", syncHash);
  if (!("IntersectionObserver" in window)) return;

  const sections = [...byId.keys()].map(id => document.getElementById(id)).filter(Boolean);
  // Returning to the introduction must clear the last section's highlight.
  const hero = document.querySelector(".hero");
  let observer;
  let resizeFrame = 0;
  function observeSections() {
    observer?.disconnect();
    // Percentage root margins are based on width, so use viewport height here.
    const height = Math.max(1, window.innerHeight || document.documentElement.clientHeight);
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActive(entry.target === hero ? "" : entry.target.id);
      });
    }, { rootMargin: `${-height * .38}px 0px ${-height * .55}px 0px` });
    sections.forEach(section => observer.observe(section));
    if (hero) observer.observe(hero);
  }
  observeSections();
  window.addEventListener("resize", () => {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      observeSections();
    });
  });
}

function setupMetricCountUp() {
  const values = document.querySelectorAll(".metric-value[data-count]");
  if (!values.length) return;
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const disabled = () => reduced.matches || root.dataset.motionPaused === "true" || document.hidden;
  const frames = new Map();
  const settled = new WeakSet();
  let observer;

  function settle(value) {
    const frame = frames.get(value);
    if (frame) window.cancelAnimationFrame(frame);
    frames.delete(value);
    value.textContent = metricNumber.format(value.dataset.count);
    settled.add(value);
    observer?.unobserve(value);
  }
  function syncMotion() {
    if (!disabled()) return;
    values.forEach(settle);
    observer?.disconnect();
  }

  if (!("IntersectionObserver" in window) || disabled()) {
    values.forEach(settle);
    return;
  }

  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || settled.has(entry.target)) return;
        observer.unobserve(entry.target);
        if (disabled()) { settle(entry.target); return; }
        const target = Number(entry.target.dataset.count);
        if (!Number.isFinite(target)) return;
        const duration = 1100;
        const started = performance.now();

        function step(now) {
          frames.delete(entry.target);
          if (settled.has(entry.target)) return;
          if (disabled() || entry.target.isConnected === false) { settle(entry.target); return; }
          const t = Math.min(1, (now - started) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          entry.target.textContent = metricNumber.format(Math.round(target * eased));
          if (t < 1) frames.set(entry.target, window.requestAnimationFrame(step));
          else settled.add(entry.target);
        }
        frames.set(entry.target, window.requestAnimationFrame(step));
      });
    },
    { threshold: 0.6 }
  );

  values.forEach((value) => observer.observe(value));
  document.addEventListener("qt-motionchange", syncMotion);
  document.addEventListener("visibilitychange", syncMotion);
  if (reduced.addEventListener) reduced.addEventListener("change", syncMotion);
  else reduced.addListener?.(syncMotion);
}

/* ---------- bootstrap ---------- */

function bootstrap() {
  renderContacts();
  renderMetrics();
  setupJournalFilters();
  renderNews();
  archiveApi = setupArchive();
  setupCopyButtons();
  setupThemeToggle();
  setupChrome();
  setupRevealObserver();
  setupActiveNav();
  setupMetricCountUp();
  setupLivePublications();
}

document.addEventListener("DOMContentLoaded", bootstrap);
