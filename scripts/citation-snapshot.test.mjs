import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const context={window:{},document:{addEventListener(){}}};vm.createContext(context);
for(const file of ['site-data.js','site.js'])vm.runInContext(readFileSync(new URL('../assets/'+file,import.meta.url),'utf8'),context);
const data=context.window.siteData;

test('citation history contains only dated, earlier readings for the same Scholar profile', () => {
  const { citationSnapshot, citationHistory } = data.profile;
  assert.equal(citationSnapshot.source, 'Google Scholar');
  assert.equal(citationSnapshot.profileId, 'D5kHbeAAAAAJ');
  // Archived homepage snapshots in e8ef7d4, 9186aad, 18ebf15 and 69bba8a, respectively.
  assert.deepEqual(Array.from(citationHistory.slice(0, 4), point => ({ ...point })), [
    { date: '2026-08-01', citations: 998 },
    { date: '2026-08-03', citations: 988 },
    { date: '2026-08-09', citations: 991 },
    { date: '2026-10-03', citations: 1025 }
  ]);
  for (const [i, point] of citationHistory.entries()) {
    assert.ok(Number.isInteger(point.citations) && point.citations >= 0);
    assert.ok(point.date < (citationHistory[i + 1]?.date ?? citationSnapshot.recordedAt));
  }
});

test('the displayed metrics agree with the current Scholar reading, including distinct versions', () => {
  const { citationSnapshot, updatedAt, metrics } = data.profile;
  assert.equal(updatedAt, citationSnapshot.recordedAt);
  assert.ok(metrics.every(m => m.note.endsWith(updatedAt)));
  const versions = data.publications.flatMap(p => [p, ...(p.preprints || [])]);
  const counts = versions.filter(p => p.citationsUpdatedAt === updatedAt)
    .map(p => p.citations).sort((a, b) => b - a);
  assert.ok(counts.length && counts.every(Number.isInteger));
  assert.deepEqual(Object.fromEntries(metrics.map(m => [m.label, Number(m.value)])), {
    Citations: counts.reduce((a, b) => a + b, 0),
    'h-index': counts.filter((n, i) => n >= i + 1).length,
    'i10-index': counts.filter(n => n >= 10).length
  });
  assert.equal(data.publications.find(p => p.storyId === 'dual-decoupling-attention').year, 2025);
});

test('an unavailable count and a dated reading are distinct from a current zero', () => {
  assert.equal(context.citationLabel({ citations: null }), 'Citations unavailable');
  assert.equal(context.citationLabel({ citations: 11, citationsUpdatedAt: '2026-08-09' }), 'Cited by 11 · 2026-08-09');
  assert.equal(context.citationLabel({ citations: 0 }), 'Cited by 0');
  assert.equal(context.citationLabel({ status: 'accepted', citations: null }), 'Accepted · Forthcoming');
});
