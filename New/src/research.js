/**
 * Deterministic, evidence-first research orchestration.
 * It deliberately does not use hidden reasoning or invent facts: every output
 * claim is a sentence found in a user-supplied source and carries evidence.
 */
const STOP_WORDS = new Set('a an and are as at be been but by for from has have how in is it its of on or that the their this to was were what when where which who will with'.split(' '));

export function cleanText(value = '') {
  return String(value).replace(/\s+/g, ' ').trim();
}

export function sentences(text) {
  return cleanText(text).match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map(cleanText).filter((item) => item.length >= 35) ?? [];
}

export function keywords(text) {
  return [...new Set(cleanText(text).toLowerCase().match(/[a-z][a-z0-9'-]{2,}/g) || [])]
    .filter((word) => !STOP_WORDS.has(word));
}

function scoreOverlap(left, right) {
  const a = new Set(keywords(left));
  const b = new Set(keywords(right));
  if (!a.size || !b.size) return 0;
  let hits = 0;
  for (const term of a) if (b.has(term)) hits += 1;
  return hits / Math.min(a.size, b.size);
}

function sentenceScore(sentence, question) {
  const numericBonus = /\b\d+(?:\.\d+)?(?:%| million| billion| days| months| years)?\b/i.test(sentence) ? 0.35 : 0;
  const actionBonus = /\b(announced|reported|said|found|increased|decreased|reduced|confirmed|will|expects|plans)\b/i.test(sentence) ? 0.2 : 0;
  return scoreOverlap(sentence, question) + numericBonus + actionBonus;
}

export function validateSources(sources) {
  if (!Array.isArray(sources)) throw new Error('Sources must be an array.');
  const normalized = sources.slice(0, 12).map((source, index) => ({
    id: cleanText(source.id) || `source-${index + 1}`,
    title: cleanText(source.title).slice(0, 140) || `Untitled source ${index + 1}`,
    publisher: cleanText(source.publisher).slice(0, 80) || 'Unspecified publisher',
    url: cleanText(source.url).slice(0, 500),
    date: cleanText(source.date).slice(0, 32),
    text: cleanText(source.text).slice(0, 12000)
  })).filter((source) => source.text.length >= 60);
  if (!normalized.length) throw new Error('Add at least one source with 60 or more characters of text.');
  return normalized;
}

export function buildResearch(question, rawSources) {
  const query = cleanText(question);
  if (query.length < 8) throw new Error('Enter a specific research question (at least 8 characters).');
  const sources = validateSources(rawSources);
  const sourceSentences = sources.flatMap((source) => sentences(source.text).map((text) => ({ ...source, text })));
  const candidates = sourceSentences
    .map((item) => ({ ...item, relevance: sentenceScore(item.text, query) }))
    .filter((item) => item.relevance >= 0.18)
    .sort((a, b) => b.relevance - a.relevance || a.id.localeCompare(b.id));

  const selected = [];
  for (const candidate of candidates) {
    // Keep distinct statements; near duplicates are represented once with multiple citations.
    // Similar language is normally a duplicate, except when the sources use it
    // to make incompatible numeric assertions. Keep both so the review can flag it.
    if (!selected.some((item) => scoreOverlap(item.text, candidate.text) >= 0.78 && !hasNumericConflict(item.text, candidate.text))) selected.push(candidate);
    if (selected.length === 5) break;
  }
  if (!selected.length) {
    selected.push(...sourceSentences.slice(0, Math.min(3, sourceSentences.length)).map((item) => ({ ...item, relevance: 0 })));
  }

  const claims = selected.map((candidate, index) => {
    const related = sourceSentences
      .filter((other) => other.id !== candidate.id && scoreOverlap(candidate.text, other.text) >= 0.44)
      .sort((a, b) => scoreOverlap(candidate.text, b.text) - scoreOverlap(candidate.text, a.text));
    const citations = [candidate, ...related.slice(0, 2)].map((item) => ({
      sourceId: item.id, title: item.title, publisher: item.publisher, url: item.url, date: item.date, excerpt: item.text
    }));
    const hasConflict = related.some((item) => hasNumericConflict(candidate.text, item.text));
    const status = hasConflict ? 'disputed' : citations.length >= 2 ? 'verified' : 'supported';
    return { id: `claim-${index + 1}`, text: candidate.text, status, citations, relevance: Math.round(candidate.relevance * 100) };
  });

  const weighted = claims.reduce((sum, claim) => sum + ({ verified: 1, supported: 0.72, disputed: 0.22, insufficient: 0 }[claim.status] ?? 0), 0);
  const groundedness = claims.length ? Math.round((weighted / claims.length) * 100) : 0;
  const sourceMix = new Set(claims.flatMap((claim) => claim.citations.map((citation) => citation.publisher))).size;
  const riskFlags = [];
  if (claims.some((claim) => claim.status === 'disputed')) riskFlags.push('At least one claim has conflicting numeric evidence. Review the cited excerpts.');
  if (sourceMix < 2) riskFlags.push('The brief relies on a single publisher. Add an independent source before acting on it.');
  if (sources.some((source) => !source.date)) riskFlags.push('One or more sources have no publication date; recency cannot be assessed.');
  if (!riskFlags.length) riskFlags.push('No mechanical conflicts found. This is evidence support, not proof of causation.');

  return {
    question: query,
    generatedAt: new Date().toISOString(),
    sources, claims, groundedness, sourceMix, riskFlags,
    summary: makeSummary(query, claims),
    agentLog: [
      { agent: 'Researcher', state: 'complete', detail: `Read ${sources.length} source${sources.length === 1 ? '' : 's'} and selected ${claims.length} question-relevant statements.` },
      { agent: 'Fact-checker', state: claims.some((claim) => claim.status === 'disputed') ? 'attention' : 'complete', detail: `${claims.filter((claim) => claim.status === 'verified').length} cross-supported claim(s); every claim links to its source excerpt.` },
      { agent: 'Editor', state: 'complete', detail: `Created an evidence-first brief with a ${groundedness}/100 groundedness score and explicit caveats.` }
    ]
  };
}

function hasNumericConflict(left, right) {
  const numbers = (value) => [...value.matchAll(/\b\d{1,3}(?:,\d{3})*(?:\.\d+)?(?:%| million| billion)?\b/gi)].map((match) => match[0].toLowerCase());
  const a = numbers(left); const b = numbers(right);
  // A shared date is compatible; a material number that appears only on one
  // side is not. The surrounding-language threshold limits false positives.
  return a.length > 0 && b.length > 0 && a.some((value) => !b.includes(value)) && b.some((value) => !a.includes(value)) && scoreOverlap(left, right) > 0.55;
}

function makeSummary(question, claims) {
  const safeClaims = claims.filter((claim) => claim.status !== 'disputed').slice(0, 3);
  if (!safeClaims.length) return `The supplied evidence does not establish a stable answer to “${question}”. The claims below need human review.`;
  return safeClaims.map((claim) => claim.text).join(' ');
}
