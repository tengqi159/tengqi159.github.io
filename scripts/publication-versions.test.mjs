import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const c={URL,window:{},document:{addEventListener(){}}};vm.createContext(c);
for(const file of ['site-data.js','paper-stories.js','paper-explainer.js','site.js'])vm.runInContext(readFileSync(new URL('../assets/'+file,import.meta.url),'utf8'),c);
const data=c.window.siteData;

test('verified journal and arXiv pairs occupy one archive entry each',()=>{
  assert.equal(data.publications.length,15);
  assert.equal(new Set(data.publications.map(p=>p.storyId)).size,15);
  assert.equal(data.publications.filter(p=>p.type==='Preprint').length,0);
  for(const [id,arxiv] of [['danhar','2006.14435'],['lego-cnn','2005.03948']]){
    const [pub]=data.publications.filter(p=>p.storyId===id);
    assert.equal(pub.type,'Journal article');
    assert.ok(Number.isInteger(pub.citations));
    assert.equal(pub.preprints.length,1);
    assert.equal(pub.preprints[0].link,'https://arxiv.org/abs/'+arxiv);
    const links=c.createPaperLinks(pub,'');
    assert.match(links,/doi\.org/);
    assert.match(links,new RegExp('arxiv\\.org/abs/'+arxiv.replace('.','\\.')));
    assert.match(links,/arXiv preprint for/);
    const [version] = pub.preprints;
    if (version.citationsUpdatedAt === data.profile.updatedAt) {
      assert.ok(links.includes(`>arXiv · Cited by ${version.citations}<`));
    } else {
      assert.doesNotMatch(links, />arXiv · Cited by/);
    }
    assert.match(c.bibtexFor(pub),/^@article/);
    assert.doesNotMatch(c.bibtexFor(pub),/10\.48550/);
  }
});

test('preprint title aliases and IDs find the canonical journal record',()=>{
  const lego=data.publications.find(p=>p.storyId==='lego-cnn');
  for(const query of ['efficient convolutional neural networks','2005.03948','arxiv'])assert.ok(c.publicationSearchText(lego).includes(query));
  const danhar=data.publications.find(p=>p.storyId==='danhar');
  assert.ok(c.publicationSearchText(danhar).includes('2006.14435'));
});

test('metadata enrichment preserves preprint links and version-specific counts',()=>{
  const pub=data.publications.find(p=>p.storyId==='danhar');
  const [merged]=c.mergePublicationMetadata([pub],[{title:pub.title,doi:pub.link,venue:'Applied Soft Computing',details:'Vol. 111',citations:999}]);
  assert.equal(merged.citations,pub.citations);
  assert.deepEqual(merged.preprints,pub.preprints);
  assert.equal(merged.preprints[0].citations,pub.preprints[0].citations);
});

test('accepted unpublished entries suppress even accidental nested preprint links',()=>{
  const links=c.createPaperLinks({title:'Accepted work',status:'accepted',preprints:[{link:'https://arxiv.org/abs/2005.03948'}]},'');
  assert.doesNotMatch(links,/<a\b|arxiv\.org/);
});

test('archive views share one catalog with an editorial default and independent citation order', () => {
  const selected = c.archivePapers(data.publications, 'selected', '', '');
  assert.deepEqual(Array.from(selected, p => p.storyId), ['psdnet', 'rephar', 'local-loss-cnn', 'danhar', 'mirage']);
  const recent = c.archivePapers(data.publications, 'recent', '', '');
  assert.equal(recent.length, 15);
  assert.ok(recent.every((p, i) => !i || p.year <= recent[i - 1].year));
  const cited = c.archivePapers(data.publications, 'citations', '', '');
  assert.equal(cited.length, 15);
  assert.ok(cited.every((p, i) => !i || (cited[i - 1].citations ?? -1) >= (p.citations ?? -1)));
});

test('full-catalog search covers method names, author variants, keywords and journal DOIs', () => {
  const matches = (query, year = '') => Array.from(c.archivePapers(data.publications, 'selected', query, year), p => p.storyId);
  for (const story of c.window.paperStories) assert.deepEqual(matches(story.shortName), [story.id]);
  for (const pub of data.publications.filter(p => p.bibliography)) {
    assert.deepEqual(matches(pub.bibliography.doi), [pub.storyId]);
    assert.deepEqual(matches(pub.link), [pub.storyId]);
  }
  for (const author of ['Qi Teng', 'Q Teng', 'Q. Teng', '滕起']) assert.equal(matches(author).length, 15);
  assert.deepEqual(matches('NeurIPS', '2026').sort(), ['mirage', 'psdnet']);
  assert.deepEqual(matches('local loss cnn'), ['local-loss-cnn']);
  assert.deepEqual(matches('Raspberry Pi', '2023'), ['rephar']);
  assert.deepEqual(matches('psdnet', '2025'), []);
  assert.deepEqual(matches('2005.03948'), ['lego-cnn']);
  assert.ok(!matches('X. Wang').includes('attention-multistep-dynamics'));
});

test('Profile year filters cover the full archive, including accepted papers', () => {
  let total = 0;
  for (const year of new Set(data.publications.map(p => p.year))) {
    const expected = data.publications.filter(p => p.year === year);
    const actual = c.archivePapers(data.publications, 'recent', '', String(year));
    assert.deepEqual(new Set(actual), new Set(expected), String(year));
    total += actual.length;
  }
  assert.equal(total, data.publications.length);
});

test('the seven Profile research themes link to all five distinct research directions', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const themes = html.match(/<div\b[^>]*\sclass="[^"]*\bkeyword-row\b[^"]*"[^>]*>([\s\S]*?)<\/div>/)[1];
  const targets = Array.from(themes.matchAll(/<a\b[^>]*\shref="#([^"]+)"/g), m => m[1]);
  const rows = html.match(/<article\b[^>]*\sclass="[^"]*\bdirection-row\b[^"]*"[^>]*>/g);
  const ids = new Set(rows.map(row => row.match(/\sid="([^"]+)"/)[1]));
  assert.equal(targets.length, 7);
  assert.equal(rows.length, 5);
  assert.equal(ids.size, 5);
  assert.deepEqual(new Set(targets), ids);
});

test('all eight venue links select only their own papers, with or without a year filter', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const list = html.match(/<ul[^>]*id="venue-list"[^>]*>([\s\S]*?)<\/ul>/)[1];
  const labels = Array.from(list.matchAll(/<a href="#publications">([^<]+)<\/a>/g), m => m[1]);
  const names = {
    'IEEE JBHI': 'IEEE Journal of Biomedical and Health Informatics',
    'IEEE TETCI': 'IEEE Transactions on Emerging Topics in Computational Intelligence',
    'IEEE TIM': 'IEEE Transactions on Instrumentation and Measurement',
    HCIS: 'Human-centric Computing and Information Sciences'
  };
  const venue = p => p.bibliography?.journal || p.venue;
  assert.equal(labels.length, 8);
  assert.deepEqual(new Set(labels.map(label => names[label] || label)), new Set(data.publications.map(venue)));
  const years = new Set(['', ...data.publications.map(p => String(p.year))]);
  for (const label of labels) {
    const papers = data.publications.filter(p => venue(p) === (names[label] || label));
    for (const year of years) {
      const expected = papers.filter(p => !year || String(p.year) === year);
      const actual = c.archivePapers(data.publications, 'recent', label, year);
      assert.deepEqual(new Set(actual), new Set(expected), label + ' ' + year);
    }
  }
});

test('DOI, Scholar and citation controls identify their paper for screen readers', () => {
  const paper = data.publications.find(p => p.storyId === 'rephar');
  const links = c.createPaperLinks(paper, '');
  for (const label of ['DOI for', 'Scholar search for', 'Cite']) {
    assert.ok(links.includes('aria-label="' + label + ' ' + paper.title));
  }
});

test('OpenAlex skips a fully verified archive and reports only real metadata changes', async () => {
  const badge = {hidden: true}, stamp = {};
  let requests = 0;
  const context = {
    window: {siteData: data}, AbortController, setTimeout, clearTimeout,
    document: {addEventListener() {}, getElementById(id) { return id === 'data-stamp' ? stamp : badge; }},
    async fetch(url) {
      requests++;
      const result = url.includes('/authors/') ? {id: 'A1'} : {results: [{
        display_name: 'New paper', publication_year: 2026, primary_location: {source: {display_name: 'Journal'}}
      }]};
      return {ok: true, json: async () => result};
    }
  };
  vm.createContext(context);
  vm.runInContext(readFileSync(new URL('../assets/site.js', import.meta.url), 'utf8'), context);
  await context.setupLivePublications();
  assert.equal(requests, 0);
  const archive = vm.runInContext('state.publications', context);
  archive.push({title: 'Unmatched work'});
  await context.setupLivePublications();
  assert.equal(requests, 2);
  assert.ok(badge.hidden);
  assert.doesNotMatch(stamp.textContent, /OpenAlex/);
  archive.push({title: 'New paper'});
  await context.setupLivePublications();
  assert.equal(badge.hidden, false);
  assert.match(stamp.textContent, /OpenAlex/);
});
