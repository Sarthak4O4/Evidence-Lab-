import test from 'node:test';
import assert from 'node:assert/strict';
import { buildResearch, cleanText, validateSources } from '../src/research.js';

const sources = [
  { title: 'Primary report', publisher: 'Utility', date: '2026-09-18', text: 'The utility announced that phase one is scheduled for completion in March 2027. The project will reduce outage duration for approximately 240,000 customers in Harbor district.' },
  { title: 'Independent review', publisher: 'Regulator', date: '2026-09-20', text: 'The regulator confirmed the project is expected to finish by March 2027. Its review says the reliability benefit applies to about 240,000 customers in Harbor district.' }
];

test('normalizes whitespace safely', () => assert.equal(cleanText('  a\n  b  '), 'a b'));
test('rejects empty source packets', () => assert.throws(() => validateSources([]), /at least one source/));
test('creates source-backed claims and a score', () => {
  const result = buildResearch('When will phase one finish and who benefits?', sources);
  assert.equal(result.sources.length, 2);
  assert.ok(result.claims.length > 0);
  assert.ok(result.claims.every((claim) => claim.citations.length >= 1));
  assert.ok(result.claims.every((claim) => claim.citations[0].excerpt.includes(claim.text)));
  assert.ok(result.groundedness >= 0 && result.groundedness <= 100);
  assert.match(result.summary, /March 2027|240,000/);
});
test('rejects underspecified questions', () => assert.throws(() => buildResearch('Why?', sources), /specific research question/));
test('flags disagreement between similar numeric claims', () => {
  const conflicting = [
    { title: 'A', publisher: 'A', text: 'The program will serve 240,000 Harbor customers and finish in March 2027.' },
    { title: 'B', publisher: 'B', text: 'The program will serve 180,000 Harbor customers and finish in March 2027.' }
  ];
  const result = buildResearch('How many Harbor customers will the program serve?', conflicting);
  assert.ok(result.claims.some((claim) => claim.status === 'disputed'));
});
