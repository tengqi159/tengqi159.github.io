import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const scriptUrl = new URL('./refresh-data.mjs', import.meta.url);
const scriptSource = readFileSync(scriptUrl, 'utf8')
  .replace(/^#![^\n]*\n/, '')
  .replace(/^import .*;\n/gm, '')
  .replaceAll('import.meta.url', JSON.stringify('file:///fixture/scripts/refresh-data.mjs'))
  .replace(/\nmain\(\)\.catch\(\(error\) => \{[\s\S]*?\n\}\);\s*$/, '\n');
assert.doesNotMatch(scriptSource, /main\(\)\.catch/, 'Tests must not auto-run main or issue network requests.');

function loadScript(overrides = {}) {
  const context = {
    URL, AbortSignal, vm,
    console: { log() {}, error() {} },
    process: { exit() { throw new Error('Unexpected process.exit'); } },
    fetch() { throw new Error('Network is unavailable in this test'); },
    readFileSync() { throw new Error('Unexpected filesystem read'); },
    writeFileSync() { throw new Error('Unexpected filesystem write'); },
    ...overrides
  };
  vm.createContext(context);
  vm.runInContext(scriptSource, context, { timeout: 5000 });
  return context;
}

const excludedTitle = 'Frailty-Focused Movement Monitoring: A Single-Camera System Using Joint Angles for Assessing Chair-Based Exercise Quality';
const excludedDoi = '10.3390/s25133907';
const secondTitle = 'Innovative Chair and System Designs to Enhance Resistance Training Outcomes for the Elderly';
const secondDoi = '10.3390/healthcare12191926';
const exclusions = [{ title: excludedTitle, doi: excludedDoi }, { title: secondTitle, doi: secondDoi }];

test('the removed CSFO correction stays excluded while the original article remains',()=>{
  const c={window:{}};vm.createContext(c);
  for(const file of ['site-data.js','paper-stories.js']) vm.runInContext(readFileSync(new URL('../assets/'+file,import.meta.url),'utf8'),c);
  const {siteData,paperStories}=c.window;
  assert.ok(!siteData.publications.some(p=>p.storyId==='csfo-correction'));
  assert.ok(!paperStories.some(p=>p.id==='csfo-correction'));
  assert.ok(siteData.publications.some(p=>p.storyId==='csfo'));
  const excluded=loadScript().isExcludedPublication;
  assert.equal(excluded({doi:'10.1109/JSEN.2025.3610164'},siteData.excludedPublications),true);
  assert.equal(excluded({doi:'10.1109/JSEN.2025.3534413'},siteData.excludedPublications),false);
});

test('exclusion matches the complete normalized title without truncating it', () => {
  const { isExcludedPublication: excluded } = loadScript();
  assert.equal(excluded({ title: excludedTitle.toUpperCase().replaceAll('-', ' ') }, exclusions), true);
  const sharedPrefix = 'A'.repeat(90);
  assert.equal(excluded({ title: `${sharedPrefix} different paper` }, [{ title: `${sharedPrefix} rejected paper` }]), false);
  assert.equal(excluded({ title: 'A completely different article' }, exclusions), false);
});

test('DOI exclusion accepts bare DOI and resolver links independently of title', () => {
  const { isExcludedPublication: excluded } = loadScript();
  for (const doi of [excludedDoi, `DOI: ${excludedDoi.toUpperCase()}`, `https://doi.org/${excludedDoi}`, `http://dx.doi.org/${excludedDoi.toUpperCase()}?source=example`]) {
    assert.equal(excluded({ title: 'An alternate article title', doi }, exclusions), true);
    assert.equal(excluded({ link: doi }, exclusions), true);
  }
  assert.equal(excluded({ doi: '10.3390/s251339070' }, exclusions), false);
  assert.equal(excluded({ link: 'https://example.org/article' }, [{ link: 'https://example.org/article' }]), false);
});

test('missing titles, links, exclusions and publications never match empty keys', () => {
  const { isExcludedPublication: excluded } = loadScript();
  assert.equal(excluded(undefined, exclusions), false);
  assert.equal(excluded({}, [{}]), false);
  assert.equal(excluded({ title: excludedTitle }), false);
  assert.equal(excluded({ title: excludedTitle }, null), false);
});

const scholarRow = (title, citations, venue = 'Sensors', year = '2026') => `<tr class="gsc_a_tr"><td><a class="gsc_a_at">${title}</a><div class="gs_gray">Q Teng</div><div class="gs_gray">${venue}</div></td><td><a class="gsc_a_ac gs_ibl">${citations}</a></td><td><span class="gsc_a_h gsc_a_hc gs_ibl">${year}</span></td></tr>`;

test('mock refresh cannot resurrect excluded Scholar papers or verified records', async () => {
  const goodTitle = 'A useful sensor study';
  const normalTitle = 'Another useful paper';
  const acceptedTitle = 'An accepted unpublished paper';
  const data = {
    profile: { updatedAt: '2026-08-09', metrics: [{ label: 'Citations', value: '90' }, { label: 'h-index', value: '9' }, { label: 'i10-index', value: '10' }] },
    excludedPublications: exclusions,
    publications: [
      { title: excludedTitle, link: `https://doi.org/${excludedDoi}`, citations: 999, verified: true, storyId: 'wrong-author' },
      { title: 'A renamed wrong-author paper', link: `https://doi.org/${excludedDoi}`, verified: true },
      { title: secondTitle, link: `https://doi.org/${secondDoi}`, verified: true },
      { title: goodTitle, link: 'https://doi.org/10.1234/good', verified: true, metadataVerified: true, storyId: 'good-story', selected: true, citations: 4 },
      { title: normalTitle, link: 'https://doi.org/10.1234/normal', verified: true, storyId: 'normal-story', citations: 1 },
      { title: acceptedTitle, status: 'accepted', storyId: 'mirage', verified: true, citations: 0, year: 2026 },
      { title: 'Another accepted unpublished paper', status: 'accepted', storyId: 'psdnet', verified: true, citations: 0, year: 2026 }
    ]
  };
  const html = '<th>Since 2021</th>' + ['100', '80', '10', '9', '11', '10'].map(value => `<td class="gsc_rsb_std">${value}</td>`).join('') +
    scholarRow(excludedTitle, '999') + scholarRow('A renamed wrong-author paper', '7') + scholarRow(secondTitle, '9') +
    scholarRow(goodTitle, '12') + scholarRow(normalTitle, '3') + scholarRow(acceptedTitle, '2');
  const requests = [];
  let savedCode;
  const context = loadScript({
    readFileSync(file) { assert.equal(file.pathname, '/fixture/assets/site-data.js'); return `window.siteData = ${JSON.stringify(data)};\n`; },
    writeFileSync(file, code) { assert.equal(file.pathname, '/fixture/assets/site-data.js'); savedCode = code; },
    async fetch(value) {
      const url = String(value); requests.push(url);
      if (url.startsWith('https://scholar.google.com/citations?')) return { ok: true, text: async () => html };
      if (url.startsWith('https://api.openalex.org/authors/')) return { ok: true, json: async () => ({ id: 'https://openalex.org/A_TEST' }) };
      if (url.startsWith('https://api.openalex.org/works?')) return { ok: true, json: async () => ({ results: [] }) };
      throw new Error(`Unexpected mock request: ${url}`);
    }
  });
  await context.main();
  assert.ok(savedCode, 'The mocked successful refresh should write a snapshot.');
  const refreshed = context.parseSiteData(savedCode);
  assert.equal(refreshed.publications.length, 4);
  assert.equal(refreshed.publications.some(pub => context.isExcludedPublication(pub, exclusions)), false);
  const good = refreshed.publications.find(pub => pub.title === goodTitle);
  assert.equal(good.citations, 12);
  assert.equal(good.verified, true);
  assert.equal(good.metadataVerified, true);
  assert.equal(good.storyId, 'good-story');
  assert.equal(good.selected, true);
  const normal = refreshed.publications.find(pub => pub.title === normalTitle);
  assert.equal(normal.citations, 3);
  assert.equal(normal.verified, true);
  assert.equal(normal.storyId, 'normal-story');
  for (const id of ['mirage', 'psdnet']) {
    const accepted = refreshed.publications.find(pub => pub.storyId === id);
    assert.equal(accepted.status, 'accepted');
    assert.equal(accepted.verified, true);
    assert.equal(accepted.citations, 0);
    assert.equal(Object.hasOwn(accepted, 'link'), false);
  }
  assert.equal(refreshed.excludedPublications[0].doi, excludedDoi);
  assert.equal(refreshed.profile.metrics[0].value, '100');
  assert.equal(refreshed.profile.citationSnapshot.capture, 'automatic');
  assert.equal(good.citationsUpdatedAt, refreshed.profile.updatedAt);
  assert.equal(refreshed.profile.citationSnapshot.since2021.citations, 80);
  assert.match(refreshed.profile.metrics[0].note, /Google Scholar · snapshot/);
  assert.equal(requests.filter(url => url.startsWith('https://scholar.google.com/')).length, 1);
});

test('a missing Scholar count is unavailable, while an explicit zero remains zero', () => {
  const { scholarCitationFields: fields } = loadScript();
  assert.equal(fields('', '2026-10-03').citations, null);
  assert.equal(fields('', '2026-10-03').citationsUpdatedAt, undefined);
  assert.equal(fields('0', '2026-10-03').citations, 0);
  assert.equal(fields('0', '2026-10-03').citationsUpdatedAt, '2026-10-03');
  assert.equal(fields('1,025', '2026-10-03').citations, 1025);
});

test('failed or incomplete Scholar requests retain the owner snapshot and its history', async () => {
  const data = {
    profile: {
      updatedAt: '2026-10-03',
      citationSnapshot: { capture: 'owner-provided', source: 'Google Scholar', profileId: 'D5kHbeAAAAAJ', recordedAt: '2026-10-03' },
      citationHistory: [{ date: '2026-08-09', citations: 991 }],
      metrics: [{ label: 'Citations', value: '1025' }]
    },
    publications: []
  };
  const table = values => values.map(value => `<td class="gsc_rsb_std">${value}</td>`).join('');
  const row = scholarRow('Example', '2');
  const valid = table(['1025','1009','11','11','11','11']);
  for (const html of [null,valid,valid + scholarRow('Example',''),table(['1025','1009']) + row,
    table(['0','0','0','0','0','0']) + row,table(['—','1009','11','11','11','11']) + row]) {
    const messages = [];
    const context=loadScript({
      readFileSync(){return `window.siteData = ${JSON.stringify(data)};`;},
      console: {log(message) { messages.push(message); }},
      async fetch(){return html===null ? {ok:false,status:403} : {ok:true,text:async()=>html};}
    });
    await context.main();
    assert.equal(context.process.exitCode, 1);
    assert.match(messages.join(' '),/::warning title=Scholar refresh skipped::.*2026-10-03/);
  }
});

const danharTitle = 'DanHAR: Dual attention network for multimodal human activity recognition using wearable sensors';
const legoTitle = 'Layer-wise training convolutional neural networks with smaller filters for human activity recognition using wearable sensors';
const legoAlias = 'Efficient convolutional neural networks with smaller filters for human activity recognition using wearable sensors';

function mergedVersions() {
  return [
    {
      title: danharTitle, link: 'https://doi.org/10.1016/j.asoc.2021.107728',
      venue: 'Applied Soft Computing', details: 'Vol. 111 · 2021', year: 2021,
      type: 'Journal article', citations: 254, citationsUpdatedAt: '2026-10-03',
      verified: true, metadataVerified: true, selected: true, storyId: 'danhar',
      preprints: [{
        title: danharTitle.toUpperCase(), link: 'https://arxiv.org/abs/2006.14435',
        doi: '10.48550/arxiv.2006.14435', citations: 11, citationsUpdatedAt: '2026-08-09'
      }]
    },
    {
      title: legoTitle, link: 'https://doi.org/10.1109/JSEN.2020.3015521',
      venue: 'IEEE Sensors Journal', details: '2020', year: 2020,
      type: 'Journal article', citations: 166, citationsUpdatedAt: '2026-10-03',
      verified: true, metadataVerified: true, selected: true, storyId: 'lego-cnn',
      preprints: [{
        title: legoTitle, scholarTitleAliases: [legoAlias],
        link: 'https://arxiv.org/abs/2005.03948', doi: '10.48550/arxiv.2005.03948',
        citations: 16, citationsUpdatedAt: '2026-10-03'
      }]
    }
  ];
}

async function refreshFixture(publications, rows, works = [], profile) {
  const data = {
    profile: profile ?? { metrics: [{ label: 'Citations', value: '1000' }, { label: 'h-index', value: '10' }] },
    publications
  };
  const html = '<th>Since 2021</th>' + ['1025', '1009', '11', '11', '11', '11']
    .map(value => `<td class="gsc_rsb_std">${value}</td>`).join('') + rows.join('');
  let saved;
  const context = loadScript({
    readFileSync() { return `window.siteData = ${JSON.stringify(data)};`; },
    writeFileSync(file, code) { saved = code; },
    async fetch(value) {
      const url = String(value);
      if (url.startsWith('https://scholar.google.com/')) return { ok: true, text: async () => html };
      if (url.startsWith('https://api.openalex.org/authors/')) return { ok: true, json: async () => ({ id: 'A_TEST' }) };
      if (url.startsWith('https://api.openalex.org/works?')) return { ok: true, json: async () => ({ results: works }) };
      throw new Error(`Unexpected mock request: ${url}`);
    }
  });
  await context.main();
  assert.ok(saved, 'Successful refresh must save a snapshot.');
  return JSON.parse(JSON.stringify(context.parseSiteData(saved)));
}

test('a changed Scholar total archives its earlier reading, including a decrease, only once per day', async () => {
  const profile = {
    citationSnapshot: { source: 'Google Scholar', profileId: 'D5kHbeAAAAAJ', recordedAt: '2025-10-03' },
    citationHistory: [{ date: '2025-08-09', citations: 991 }],
    metrics: [{ label: 'Citations', value: '1,035' }]
  };
  const rows = [scholarRow('Example', '2')];
  const refreshed = await refreshFixture([], rows, [], profile);
  assert.deepEqual(refreshed.profile.citationHistory, [
    ...profile.citationHistory, { date: '2025-10-03', citations: 1035 }
  ]);
  assert.equal(refreshed.profile.metrics[0].value, '1025');

  // The next refresh on the same date replaces the current reading in place.
  const sameDay = await refreshFixture([], rows, [], { ...profile, citationSnapshot: refreshed.profile.citationSnapshot });
  assert.deepEqual(sameDay.profile.citationHistory, profile.citationHistory);
  assert.equal(sameDay.profile.metrics[0].value, '1025');
});

test('unchanged totals and readings from other profiles or sources never enter Scholar history', async () => {
  const citationSnapshot = { source: 'Google Scholar', profileId: 'D5kHbeAAAAAJ', recordedAt: '2025-10-03' };
  for (const [value, previous] of [
    ['1,025', citationSnapshot],
    ['999', { ...citationSnapshot, source: 'OpenAlex' }],
    ['999', { ...citationSnapshot, profileId: 'someone-else' }]
  ]) {
    const profile = { citationSnapshot: previous, metrics: [{ label: 'Citations', value }] };
    const refreshed = await refreshFixture([], [scholarRow('Example', '2')], [], profile);
    assert.equal(refreshed.profile.citationHistory, undefined);
  }
});

test('refresh retains verified issue bibliography, online year and source despite truncated Scholar and conflicting OpenAlex metadata', async () => {
  const originals = [
    {
      title: 'Triple cross-domain attention on human activity recognition using wearable sensors', authors:'Y Tang, L Zhang, Q Teng, F Min, A Song',
      storyId:'triple-attention',type:'Journal article',verified:true,metadataVerified:true,citations:149,selected:true,
      venue:'IEEE Transactions on Emerging Topics in Computational Intelligence 6 (5), 1167-1176, 2022',details:'Vol. 6 (5), 1167-1176 · 2022',year:2022,onlineYear:2021,
      metadataSource:'https://doi.org/10.1109/TETCI.2021.3136642',link:'https://doi.org/10.1109/TETCI.2021.3136642',
      bibliography:{journal:'IEEE Transactions on Emerging Topics in Computational Intelligence',volume:'6',number:'5',pages:'1167-1176',year:2022,doi:'10.1109/TETCI.2021.3136642'}
    },
    {
      title:'Innovative dual-decoupling CNN with layer-wise temporal-spatial attention for sensor-based human activity recognition',authors:'Q Teng, W Li, G Hu, Y Shu, Y Liu',
      storyId:'dual-decoupling-attention',type:'Journal article',verified:true,metadataVerified:true,citations:30,
      venue:'IEEE Journal of Biomedical and Health Informatics 29 (2), 1035-1048, 2025',details:'Vol. 29 (2), 1035-1048 · 2025',year:2025,onlineYear:2024,
      metadataSource:'https://doi.org/10.1109/JBHI.2024.3488528',link:'https://doi.org/10.1109/JBHI.2024.3488528',
      bibliography:{journal:'IEEE Journal of Biomedical and Health Informatics',volume:'29',number:'2',pages:'1035-1048',year:2025,doi:'10.1109/JBHI.2024.3488528'}
    }
  ];
  const refreshed = await refreshFixture(originals, originals.map(pub=>scholarRow(pub.title,'150','IEEE …',String(pub.onlineYear))),
    originals.map(pub=>({title:pub.title,doi:pub.link,publication_year:1999,primary_location:{source:{display_name:'Wrong journal'}},biblio:{volume:'999',first_page:'1',last_page:'2'}})));
  assert.equal(refreshed.publications.length, originals.length);
  for (const original of originals) {
    const updated = refreshed.publications.find(pub=>pub.storyId===original.storyId);
    const expected = {...original,citations:150,citationsUpdatedAt:refreshed.profile.updatedAt};
    assert.deepEqual(updated,expected);
  }
});

test('all saved published bibliographies survive an abbreviated refresh with only their citation snapshots updated', async () => {
  const code = readFileSync(new URL('../assets/site-data.js',import.meta.url),'utf8');
  const originals = JSON.parse(JSON.stringify(loadScript().parseSiteData(code).publications)).filter(pub=>pub.status!=='accepted');
  assert.equal(originals.length,13);
  assert.ok(originals.every(pub=>pub.metadataVerified===true && pub.bibliography && pub.metadataSource));
  const rows = originals.map(pub=>scholarRow(pub.title,String((pub.citations || 0)+1),'IEEE &amp; other truncated journals …','1999'));
  const works = originals.map(pub=>({title:pub.title,doi:pub.link,publication_year:1999,primary_location:{source:{display_name:'Conflicting source'}},biblio:{volume:'99',first_page:'1',last_page:'2'}}));
  const refreshed = await refreshFixture(originals,rows,works);
  assert.equal(refreshed.publications.length,13);
  for (const original of originals) {
    assert.deepEqual(refreshed.publications.find(pub=>pub.storyId===original.storyId),{
      ...original,citations:(original.citations || 0)+1,citationsUpdatedAt:refreshed.profile.updatedAt
    },original.storyId);
  }
});

test('Scholar HTML entities resolve to the saved paper without losing its DOI, story or card count', async () => {
  const title = 'Attention & sensing: "A" < B > C\'s café';
  const original = {title,authors:'Q Teng',storyId:'entity-title',type:'Journal article',verified:true,metadataVerified:true,
    citations:3,year:2024,venue:'Sensors & Systems',link:'https://doi.org/10.1234/entities'};
  const refreshed = await refreshFixture([original],[scholarRow('Attention &amp; sensing: &quot;A&quot; &lt; B &gt; C&#39;s caf&#xE9;','4','Sensors&nbsp;&amp;&nbsp;Systems')]);
  assert.equal(refreshed.publications.length,1);
  assert.deepEqual(refreshed.publications[0],{...original,citations:4,citationsUpdatedAt:refreshed.profile.updatedAt});
});

test('entity decoding accepts scalar numeric values and leaves invalid code points harmless', () => {
  const {decodeHtmlEntities:decode,stripTags} = loadScript();
  assert.equal(decode('&amp;&quot;&apos;&lt;&gt;&nbsp;&#65;&#x1F600;'), '&"\'<> A😀');
  assert.equal(decode('&#x110000; &#55296; &#0; &unknown;'),'&#x110000; &#55296; &#0; &unknown;');
  assert.equal(stripTags('<b>X</b> &lt;y&gt;'), 'X <y>');
});

for (const preprintFirst of [true, false]) {
  test(`identical case-equivalent titles refresh both versions when ${preprintFirst ? 'arXiv' : 'journal'} is first`, async () => {
    const pair = [
      scholarRow(danharTitle.toUpperCase(), '12', 'arXiv (Cornell University)', '2020'),
      scholarRow(danharTitle, '255', 'Applied Soft Computing', '2021')
    ];
    if (!preprintFirst) pair.reverse();
    const publications = mergedVersions();
    if (!preprintFirst) delete publications[0].metadataVerified;
    const refreshed = await refreshFixture(publications, pair);
    const parent = refreshed.publications.find(p => p.storyId === 'danhar');
    assert.equal(refreshed.publications.length, 2);
    assert.equal(parent.citations, 255);
    assert.equal(parent.preprints[0].citations, 12);
    assert.equal(parent.preprints[0].citationsUpdatedAt, refreshed.profile.updatedAt);
    assert.equal(parent.title, danharTitle);
    assert.equal(parent.venue, 'Applied Soft Computing');
    assert.equal(parent.year, 2021);
    assert.equal(parent.link, 'https://doi.org/10.1016/j.asoc.2021.107728');
    assert.equal(parent.preprints[0].link, 'https://arxiv.org/abs/2006.14435');
    assert.equal(parent.preprints[0].doi, '10.48550/arxiv.2006.14435');
    assert.ok(!refreshed.publications.some(p => p.type === 'Preprint'));
    // The profile count is fetched once as a total, never recomputed by adding
    // the journal and preprint snapshots (which can overlap in Scholar).
    assert.equal(refreshed.profile.metrics[0].value, '1025');
    assert.equal(refreshed.profile.citationSnapshot.since2021.citations, 1009);
  });
}

test('a distinct known nested alias refreshes only preprint citations without requiring a venue marker', async () => {
  const before = mergedVersions();
  const refreshed = await refreshFixture(before, [scholarRow(legoAlias, '17', '')]);
  const parent = refreshed.publications.find(p => p.storyId === 'lego-cnn');
  const expected = JSON.parse(JSON.stringify(before[1]));
  expected.preprints[0].citations = 17;
  expected.preprints[0].citationsUpdatedAt = refreshed.profile.updatedAt;
  assert.deepEqual(parent, expected);
  assert.equal(refreshed.publications.length, 2);
});

test('a distinct explicitly known nested title also identifies the preprint without a venue marker', async () => {
  const before = mergedVersions();
  before[1].preprints[0].title = legoAlias;
  delete before[1].preprints[0].scholarTitleAliases;
  const refreshed = await refreshFixture(before, [scholarRow(legoAlias, '17', '')]);
  const parent = refreshed.publications.find(p => p.storyId === 'lego-cnn');
  assert.equal(parent.citations, 166);
  assert.equal(parent.preprints[0].citations, 17);
  assert.equal(parent.preprints[0].title, legoAlias);
  assert.equal(refreshed.publications.length, 2);
});

test('same-title preprint-only refresh preserves the entire journal snapshot and canonical nested metadata', async () => {
  const before = mergedVersions();
  const refreshed = await refreshFixture(before, [scholarRow(danharTitle, '13', 'arXiv preprint arXiv:2006.14435', '2020')]);
  const parent = refreshed.publications.find(p => p.storyId === 'danhar');
  const expected = JSON.parse(JSON.stringify(before[0]));
  expected.preprints[0].citations = 13;
  expected.preprints[0].citationsUpdatedAt = refreshed.profile.updatedAt;
  assert.deepEqual(parent, expected);
  assert.equal(refreshed.publications.length, 2);
});

test('both DanHAR and LegoCNN nested versions retain separate counts when all Scholar rows are returned', async () => {
  const before = mergedVersions();
  // Exercise both a curated journal and the ordinary rebuilding path.
  delete before[1].metadataVerified;
  const refreshed = await refreshFixture(before, [
    scholarRow(legoAlias, '18', 'arXiv preprint arXiv:2005.03948', '2020'),
    scholarRow(danharTitle, '256', 'Applied Soft Computing', '2021'),
    scholarRow(legoTitle, '167', 'IEEE Sensors Journal', '2020'),
    scholarRow(danharTitle.toUpperCase(), '14', 'arXiv (Cornell University)', '2020')
  ]);
  const danhar = refreshed.publications.find(p => p.storyId === 'danhar');
  const lego = refreshed.publications.find(p => p.storyId === 'lego-cnn');
  assert.equal(refreshed.publications.length, 2);
  assert.equal(danhar.citations, 256);
  assert.equal(danhar.preprints[0].citations, 14);
  assert.equal(lego.citations, 167);
  assert.equal(lego.preprints[0].citations, 18);
  assert.equal(lego.preprints[0].doi, before[1].preprints[0].doi);
  assert.deepEqual(lego.preprints[0].scholarTitleAliases, [legoAlias]);
  assert.equal(lego.link, before[1].link);
  assert.equal(lego.selected, true);
  assert.equal(lego.verified, true);
  assert.equal(refreshed.profile.metrics[0].value, '1025');
});

test('the saved DanHAR and LegoCNN arXiv versions occur only inside their canonical journal records', () => {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(readFileSync(new URL('../assets/site-data.js', import.meta.url), 'utf8'), context);
  const publications = context.window.siteData.publications;
  for (const [id, doi, arxivId] of [
    ['danhar', '10.1016/j.asoc.2021.107728', '2006.14435'],
    ['lego-cnn', '10.1109/JSEN.2020.3015521', '2005.03948']
  ]) {
    const parents = publications.filter(p => p.storyId === id);
    assert.equal(parents.length, 1);
    assert.equal(parents[0].type, 'Journal article');
    assert.equal(parents[0].link, `https://doi.org/${doi}`);
    assert.equal(parents[0].preprints.length, 1);
    assert.equal(parents[0].preprints[0].link, `https://arxiv.org/abs/${arxivId}`);
    assert.equal(parents[0].preprints[0].doi, `10.48550/arxiv.${arxivId}`);
    assert.ok(!publications.some(p => String(p.link).includes(arxivId)));
  }
});

test('a same-title row without preprint evidence updates only the journal record', async () => {
  const refreshed = await refreshFixture(mergedVersions(), [scholarRow(danharTitle, '257', '')]);
  const parent = refreshed.publications.find(p => p.storyId === 'danhar');
  assert.equal(parent.citations, 257);
  assert.equal(parent.preprints[0].citations, 11);
  assert.equal(parent.preprints[0].citationsUpdatedAt, '2026-08-09');
});

test('a stale standalone record for an explicitly nested version is not emitted again', async () => {
  const publications = mergedVersions();
  publications.push({
    ...publications[0].preprints[0], type: 'Preprint', venue: 'arXiv', verified: true
  });
  const refreshed = await refreshFixture(publications, [scholarRow(danharTitle, '15', 'arXiv')]);
  assert.equal(refreshed.publications.length, 2);
  assert.equal(refreshed.publications.find(p => p.storyId === 'danhar').preprints[0].citations, 15);
  assert.ok(!refreshed.publications.some(p => p.type === 'Preprint'));
});

test('unknown preprints and similar titles remain independent publications', async () => {
  const publications = mergedVersions();
  const title = `${legoTitle}: A different approach`;
  publications.push({
    title, link: 'https://arxiv.org/abs/2601.01234', type: 'Preprint',
    citations: 2, verified: true, metadataVerified: true
  });
  const refreshed = await refreshFixture(publications, [
    scholarRow(title, '3', 'arXiv preprint arXiv:2601.01234'),
    scholarRow('An unrelated uncurated preprint', '4', 'arXiv')
  ]);
  assert.equal(refreshed.publications.length, 4);
  assert.equal(refreshed.publications.find(p => p.title === title).citations, 3);
  assert.equal(refreshed.publications.find(p => p.title === title).link, 'https://arxiv.org/abs/2601.01234');
  assert.equal(refreshed.publications.find(p => p.title === 'An unrelated uncurated preprint').type, 'Preprint');
  assert.equal(refreshed.publications.find(p => p.storyId === 'lego-cnn').preprints[0].citations, 16);
});

for (const preprintFirst of [true, false]) {
  test(`unknown same-title journal and preprint stay independent in ${preprintFirst ? 'preprint-first' : 'journal-first'} order`, async () => {
    const title = 'An unrelated same-title study';
    const publications = [
      { title, link: 'https://doi.org/10.1234/unrelated', type: 'Journal article', citations: 8, verified: true, metadataVerified: true },
      { title, link: 'https://arxiv.org/abs/2601.99999', type: 'Preprint', citations: 2, verified: true, metadataVerified: true }
    ];
    const rows = [scholarRow(title, '3', 'arXiv'), scholarRow(title, '9', 'Sensors')];
    if (!preprintFirst) rows.reverse();
    const refreshed = await refreshFixture(publications, rows);
    assert.equal(refreshed.publications.length, 2);
    assert.equal(refreshed.publications.find(p => p.type === 'Preprint').citations, 3);
    assert.equal(refreshed.publications.find(p => p.type === 'Journal article').citations, 9);
  });
}

test('a browser reading updates matched versions once and rejects partial or inconsistent captures', async () => {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
  const input = {
    profileId: 'D5kHbeAAAAAJ', recordedAt: today, since: 2021,
    all: [21, 2, 1], recent: [19, 2, 1],
    papers: [['Journal A', 16], ['Early A', 5], ['Journal B', null]]
  };
  const data = {
    profile: {
      updatedAt: '2026-10-03', metrics: [{ label: 'Citations', value: '18' }],
      citationSnapshot: { source: 'Google Scholar', profileId: input.profileId, recordedAt: '2026-10-03' }
    },
    publications: [
      { title: 'Journal A', preprints: [{ title: 'Journal A', scholarTitleAliases: ['Early A'] }] },
      { title: 'Journal B', citations: 0, preprints: [{ title: 'Earlier B', citations: 9, citationsUpdatedAt: '2026-08-09' }] }
    ]
  };
  let code = `window.siteData = ${JSON.stringify(data)};\n`;
  let writes = 0;
  let capture = input;
  const context = loadScript({
    process: { argv: ['--from-browser'] },
    readFileSync(file) { return file === 0 ? JSON.stringify(capture) : code; },
    writeFileSync(file, updated) { code = updated; writes++; }
  });
  await context.main();
  await context.main();
  const saved = context.parseSiteData(code);
  assert.equal(saved.profile.citationHistory.length, 1);
  assert.equal(saved.profile.citationHistory[0].citations, 18);
  assert.equal(saved.profile.metrics[0].value, '21');
  assert.equal(saved.profile.citationSnapshot.since2021.citations, 19);
  assert.equal(saved.publications[0].citations, 16);
  assert.equal(saved.publications[0].preprints[0].citations, 5);
  assert.equal(saved.publications[1].citations, null);
  assert.equal(saved.publications[1].preprints[0].citationsUpdatedAt, '2026-08-09');
  for (const invalid of [
    { profileId: 'other' }, { recordedAt: '2026-08-09' }, { all: [21, 3, 1] }, { recent: [19, 2] },
    { all: [24, 2, 1] }, { papers: input.papers.slice(0, 2) },
    { papers: [...input.papers, ['New paper', null]] }, { papers: [...input.papers, ['Journal A', 16]] }
  ]) {
    capture = { ...input, ...invalid };
    await assert.rejects(context.main(), /Scholar|capture/);
  }
  assert.equal(writes, 1);
});
