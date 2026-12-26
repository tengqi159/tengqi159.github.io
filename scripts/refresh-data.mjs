#!/usr/bin/env node
/*
 * Auto-refresh script for the Qi Teng academic homepage.
 * Use --from-browser with a verified capture on stdin, or fetch a public profile manually.
 *
 * Data authority model:
 *  - Google Scholar is the authoritative source for BOTH the paper list
 *    (only Scholar-indexed works ever appear) and the headline metrics
 *    (Citations / h-index / i10-index). Scholar has no official API, so a browser
 *    capture or a public profile page supplies a single dated snapshot.
 *  - OpenAlex supplements per-paper metadata (DOI, venue, volume/pages).
 *    Citation counts always come from the saved or fetched Scholar snapshot.
 *  - Entries marked "verified: true" in site-data.js are user-confirmed and
 *    survive even if Scholar stops listing them (e.g. journal corrections).
 *  - Explicitly matched preprints stay nested in their journal record. Their
 *    Scholar counts are refreshed separately and never added to journal counts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const FILE = new URL("../assets/site-data.js", import.meta.url);
const SCHOLAR_USER = "D5kHbeAAAAAJ";
const ORCID = "0000-0003-3573-4146";
const MAILTO = "teqi159@gmail.com";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const normalize = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

// DOI resolver links and bare DOI values share one exact exclusion key.
function isExcludedPublication(publication, exclusions = []) {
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

function scholarCitationFields(value, date) {
  const text = String(value ?? "").trim().replace(/,/g, "");
  const citations = /^\d+$/.test(text) ? Number(text) : null;
  return { citations, citationsUpdatedAt: citations === null ? undefined : date };
}

function hasPreprintMarker(publication) {
  return /\b(?:arxiv|preprint)\b/i.test([
    publication?.venue, publication?.type, publication?.doi, publication?.link
  ].filter(Boolean).join(" "));
}

// Only curated nested titles/aliases establish a version relationship. A
// shared title needs a preprint marker; a distinct known alias is sufficient.
function knownPreprintMatch(paper, publications = []) {
  const key = normalize(paper?.title);
  if (!key) return null;
  const matches = [];
  for (const publication of publications) {
    for (const preprint of (Array.isArray(publication.preprints) ? publication.preprints : [])) {
      const names = [preprint.title, ...(Array.isArray(preprint.scholarTitleAliases) ? preprint.scholarTitleAliases : [])];
      if (!names.some(title => normalize(title) === key)) continue;
      if (hasPreprintMarker(paper) || key !== normalize(publication.title)) {
        matches.push({ publication, preprint });
      }
    }
  }
  // Ambiguous titles are not evidence for automatically merging publications.
  return matches.length === 1 ? matches[0] : null;
}

async function fetchText(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: {
      "User-Agent": UA,
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Cache-Control": "no-cache",
      Pragma: "no-cache",
      "Upgrade-Insecure-Requests": "1",
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "none"
    }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function fetchJson(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: { "User-Agent": `homepage-sync (mailto:${MAILTO})` }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function parseSiteData(code) {
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox, { timeout: 5000 });
  return sandbox.window.siteData;
}

function decodeHtmlEntities(value) {
  const named = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
  return String(value ?? "").replace(/&(?:amp|quot|apos|lt|gt|nbsp|#\d+|#x[\da-f]+);/gi, entity => {
    const key = entity.slice(1, -1).toLowerCase();
    if (Object.hasOwn(named, key)) return named[key];
    const codePoint = key.startsWith("#x") ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
    return codePoint > 0 && codePoint <= 0x10ffff && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
      ? String.fromCodePoint(codePoint) : entity;
  });
}

function stripTags(s) {
  // Decode after removing markup: an encoded comparison sign in a paper
  // title must remain text rather than being mistaken for an HTML tag.
  return decodeHtmlEntities(String(s || "").replace(/<[^>]+>/g, "")).trim();
}

async function fetchScholarSnapshot(user) {
  const papers = [];
  let metrics;
  // Scholar's list can include a stray "Articles" section header row whose
  // anchor text reads "ArticlesDual Stage-Wise ..." — drop that noise.
  const isNoiseRow = (title, cites) =>
    /^Articles[A-Z]/.test(title) && cites === "";
  let start = 0;
  const pageSize = 100;
  for (let page = 0; page < 5; page += 1) {
    const html = await fetchText(
      `https://scholar.google.com/citations?user=${user}&hl=en&cstart=${start}&pagesize=${pageSize}`
    );
    // Read counts and titles from the same response. A partial metrics table
    // must not advance the snapshot date while retaining old index values.
    if (page === 0) {
      const cells = [...html.matchAll(/<td class="gsc_rsb_std">([^<]*)<\/td>/g)]
        .map(match => match[1].trim().replaceAll(",", ""));
      if (cells.length !== 6 || cells.some(value => !/^\d+$/.test(value))) {
        throw new Error("Incomplete Scholar metrics");
      }
      const [citations, recent, hIndex, recentH, i10Index, recentI10] = cells;
      const since = html.match(/\bSince (\d{4})\b/)?.[1];
      metrics = { citations, hIndex, i10Index, since,
        recent: { citations: Number(recent), hIndex: Number(recentH), i10Index: Number(recentI10) } };
    }
    const rows = [...html.matchAll(/<tr class="gsc_a_tr">([\s\S]*?)<\/tr>/g)];
    if (!rows.length) break;
    for (const match of rows) {
      const row = match[1];
      const titleMatch = row.match(/class="gsc_a_at"[^>]*>([\s\S]*?)<\/a>/);
      if (!titleMatch) continue;
      const title = stripTags(titleMatch[1]);
      const grays = [...row.matchAll(/class="gs_gray">([\s\S]*?)<\/div>/g)].map(
        (m) => stripTags(m[1])
      );
      const citesMatch = row.match(/class="gsc_a_ac gs_ibl"[^>]*>([^<]*)</);
      const yearMatch = row.match(/class="gsc_a_h gsc_a_hc gs_ibl"[^>]*>([^<]*)</);
      papers.push({
        title,
        authors: grays[0] || "",
        venue: grays[1] || "",
        year: (yearMatch && yearMatch[1].trim()) || "",
        cites: (citesMatch && stripTags(citesMatch[1])) || ""
      });
    }
    if (rows.length < pageSize) break;
    start += pageSize;
  }
  const rows = papers.filter(p => p.title && !isNoiseRow(p.title, p.cites));
  if (!rows.length || (Number(metrics.citations) && !rows.some(p => p.cites))) {
    throw new Error("Missing Scholar publication rows or citation counts");
  }
  return { papers: rows, metrics };
}

async function fetchOpenAlexWorks(orcid, mailto) {
  const author = await fetchJson(
    `https://api.openalex.org/authors/https://orcid.org/${orcid}?mailto=${encodeURIComponent(mailto)}`
  );
  const worksData = await fetchJson(
    `https://api.openalex.org/works?filter=author.id:${encodeURIComponent(author.id)}&per-page=200&sort=publication_date:desc&mailto=${encodeURIComponent(mailto)}`
  );
  return worksData.results || [];
}

function typeLabel(type) {
  if (!type) return "Journal article";
  const t = String(type).toLowerCase();
  if (t.includes("preprint")) return "Preprint";
  if (t.includes("review")) return "Review";
  return "Journal article";
}

async function refreshPublications(data, scholarPapers, snapshotDate) {
  const openAlexWorks = await fetchOpenAlexWorks(ORCID, MAILTO).catch(error => {
    console.log(`metadata/unavailable: ${error.message} — using saved metadata`);
    return [];
  });

  // Refresh known preprints first so the parent retains their new metadata
  // whether its journal row appears before, after, or not at all in Scholar.
  const savedPublications = data.publications.filter(pub => !knownPreprintMatch(pub, data.publications));
  const preprintParents = new Set();
  const publicationRows = [];
  for (const paper of scholarPapers) {
    if (isExcludedPublication(paper, data.excludedPublications)) continue;
    const match = knownPreprintMatch(paper, savedPublications);
    if (!match) {
      publicationRows.push(paper);
      continue;
    }
    if (isExcludedPublication(match.publication, data.excludedPublications) ||
        isExcludedPublication(match.preprint, data.excludedPublications)) continue;
    Object.assign(match.preprint, scholarCitationFields(paper.cites, snapshotDate));
    preprintParents.add(match.publication);
  }

  // Keep list = Scholar papers + previously verified entries, with known
  // preprint versions represented only inside their canonical journal record.
  const nextPublications = [];
  const seen = new Set(); // normalized title + version already rebuilt
  const seenCombos = new Set(); // title|link combos already present

  for (const paper of publicationRows) {
    const key = normalize(paper.title);
    const preprintRow = hasPreprintMarker(paper);
    const versionKey = `${key}|${preprintRow ? "preprint" : "publication"}`;
    if (seen.has(versionKey)) continue;
    seen.add(versionKey);

    const candidates = savedPublications.filter(p => hasPreprintMarker(p) === preprintRow);
    const aliases = candidates.filter(p => (p.scholarTitleAliases || []).some(title => normalize(title) === key));
    const existing = aliases.length === 1 ? aliases[0] : candidates.find(p => normalize(p.title) === key);
    if (isExcludedPublication(existing, data.excludedPublications)) continue;
    // Acceptance status is curated; indexing alone does not prove publication.
    // Verified bibliography (including issue year, online year and its source)
    // stays authoritative when Scholar returns abbreviated or truncated metadata.
    if (existing?.status === "accepted" || existing?.metadataVerified) {
      nextPublications.push({...existing, ...(existing.status === "accepted" ? {} : scholarCitationFields(paper.cites, snapshotDate))});
      seenCombos.add(`${normalize(existing.title)}|${normalize(existing.link)}`);
      continue;
    }
    const openAlex = openAlexWorks.find(
      (w) => normalize(w.title) === key && hasPreprintMarker({
        type: w.type, doi: w.doi, venue: w.primary_location?.source?.display_name
      }) === preprintRow
    );
    const doi = existing?.link?.includes("doi.org")
      ? existing.link
      : openAlex?.doi
        ? openAlex.doi
        : "";
    const source = openAlex?.primary_location?.source || {};
    const biblio = openAlex?.biblio || {};
    const volume = biblio.volume ? `Vol. ${biblio.volume}` : "";
    const pages = biblio.first_page
      ? `${biblio.first_page}-${biblio.last_page || ""}`
      : "";
    const details = [
      paper.venue || source.display_name || "",
      [volume, pages].filter(Boolean).join(", "),
      paper.year || openAlex?.publication_year || ""
    ]
      .filter(Boolean)
      .join(" · ")
      .trim();

    const rebuilt = {
      ...existing,
      title: paper.title,
      authors:
        paper.authors ||
        (openAlex?.authorships || [])
          .slice(0, 12)
          .map((a) => a.author?.display_name)
          .filter(Boolean)
          .join(", ") ||
        "",
      venue: paper.venue || source.display_name || "",
      details,
      year: Number(paper.year) || openAlex?.publication_year || null,
      ...scholarCitationFields(paper.cites, snapshotDate),
      link:
        existing?.link ||
        doi ||
        `https://scholar.google.com/scholar?q=${encodeURIComponent(paper.title)}`,
      linkLabel: existing?.linkLabel || (doi ? "DOI" : "Scholar"),
      selected: existing?.selected === true,
      type: existing?.type || (preprintRow ? "Preprint" : typeLabel(openAlex?.type)),
      verified: true
    };
    if (isExcludedPublication(rebuilt, data.excludedPublications)) continue;
    nextPublications.push(rebuilt);
    seenCombos.add(`${normalize(rebuilt.title)}|${normalize(rebuilt.link)}`);
  }

  // Verified entries no longer listed by Scholar stay (e.g. corrections or
  // user-confirmed works not indexed yet). A preprint-only refresh also keeps
  // its journal parent and the saved journal citation snapshot untouched.
  for (const pub of savedPublications) {
    if ((pub.verified !== true && !preprintParents.has(pub)) || isExcludedPublication(pub, data.excludedPublications)) continue;
    const combo = `${normalize(pub.title)}|${normalize(pub.link)}`;
    if (seenCombos.has(combo)) continue;
    seenCombos.add(combo);
    nextPublications.push(pub);
  }

  data.publications = nextPublications;
}

// A signed-in reading updates counts in place. Never import account data,
// guess new publications or merge a separately cited preprint into its DOI.
function readBrowserSnapshot(input, data) {
  const { profileId, recordedAt, all, since, recent, papers } = input;
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" });
  if (profileId !== SCHOLAR_USER || recordedAt !== today || recordedAt < data.profile.updatedAt) {
    throw new Error("Wrong Scholar profile or capture date");
  }
  if (![all, recent].every(row => row.length === 3 && row.every(count)) ||
      !/^\d{4}$/.test(since) || recent.some((value, i) => value > all[i])) {
    throw new Error("Incomplete Scholar metrics");
  }
  const seen = new Set();
  const counts = [];
  for (const [rawTitle, cites] of papers) {
    const title = rawTitle.replace(/^Articles(?=Dual Stage-Wise)/, "");
    const key = normalize(title);
    const preprint = knownPreprintMatch({ title }, data.publications)?.preprint;
    const matches = preprint ? [preprint] : data.publications.filter(pub =>
      [pub.title, ...(pub.scholarTitleAliases || [])].some(name => normalize(name) === key));
    const [record] = matches;
    if (matches.length !== 1 || seen.has(record) || (cites !== null && !count(cites))) {
      throw new Error(`Check Scholar row: ${title}`);
    }
    seen.add(record);
    if (cites !== null) counts.push(cites);
    record.citations = cites;
    record.citationsUpdatedAt = cites === null ? undefined : recordedAt;
  }
  counts.sort((a, b) => b - a);
  const [citations, hIndex, i10Index] = all;
  if (data.publications.some(pub => !seen.has(pub)) || !citations ||
      counts.reduce((sum, n) => sum + n, 0) !== citations ||
      counts.filter((n, i) => n > i).length !== hIndex ||
      counts.filter(n => n >= 10).length !== i10Index) {
    throw new Error("Missing publications or Scholar totals do not match. Review the reading before publishing.");
  }
  return { citations, hIndex, i10Index, since,
    recent: { citations: recent[0], hIndex: recent[1], i10Index: recent[2] } };
}

async function main() {
  const code = readFileSync(FILE, "utf8");
  const data = parseSiteData(code);
  const previous = data.profile.citationSnapshot;
  const total = data.profile.metrics.find(metric => metric.label === "Citations");
  const { citations } = scholarCitationFields(total?.value, previous?.recordedAt);

  const fromBrowser = process.argv?.includes("--from-browser");
  let metrics, snapshotDate;
  if (fromBrowser) {
    const input = JSON.parse(readFileSync(0, "utf8"));
    metrics = readBrowserSnapshot(input, data);
    snapshotDate = input.recordedAt;
  } else {
    let snapshot;
    try {
      snapshot = await fetchScholarSnapshot(SCHOLAR_USER);
      if (Number(snapshot.metrics.citations) === 0 && citations > 0) {
        throw new Error("Unexpected reset of the Scholar citation total");
      }
    } catch (error) {
      console.log(`::warning title=Scholar refresh skipped::${error.message}. Retaining the ${data.profile.updatedAt} snapshot.`);
      process.exitCode = 1;
      return;
    }
    snapshotDate = new Date().toISOString().slice(0, 10);
    metrics = snapshot.metrics;
    await refreshPublications(data, snapshot.papers, snapshotDate);
  }

  // Keep the latest point in the live metrics, archiving only distinct earlier readings.
  if (previous?.source === "Google Scholar" && previous.profileId === SCHOLAR_USER &&
      previous.recordedAt < snapshotDate && citations !== null && citations !== Number(metrics.citations)) {
    data.profile.citationHistory ??= [];
    data.profile.citationHistory.push({ date: previous.recordedAt, citations });
  }
  for (const metric of data.profile.metrics) {
    const next = {
      Citations: metrics.citations,
      "h-index": metrics.hIndex,
      "i10-index": metrics.i10Index
    }[metric.label];
    if (next !== undefined) { metric.value = String(next); metric.note = `Google Scholar · snapshot ${snapshotDate}`; }
  }

  data.profile.updatedAt = snapshotDate;
  data.profile.citationSnapshot = { source: "Google Scholar", capture: fromBrowser ? "browser" : "automatic", recordedAt: snapshotDate, profileId: SCHOLAR_USER };
  if (metrics.since) data.profile.citationSnapshot[`since${metrics.since}`] = metrics.recent;

  const next = `window.siteData = ${JSON.stringify(data, null, 2)};\n`;
  if (next === code) {
    console.log("no-change");
    return;
  }
  writeFileSync(FILE, next);
  console.log(
    `changed: ${data.publications.length} publications, ` +
      `metrics ${metrics.citations}/${metrics.hIndex}/${metrics.i10Index}`
  );
}

main().catch((error) => {
  console.error(`refresh failed: ${error.message}`);
  process.exit(1);
});
