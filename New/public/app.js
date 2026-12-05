const demoSources = [
  {
    title: 'Aurora Grid modernization update', publisher: 'Aurora Grid', date: '2026-09-18', url: 'https://example.com/aurora-update',
    text: 'Aurora Grid announced that phase one of its modernization program is scheduled for completion in March 2027. The first phase replaces aging switching equipment in the North and Harbor districts. The company expects the work to reduce outage duration for approximately 240,000 customers once the new equipment is commissioned. Aurora Grid said planned overnight interruptions may occur during the final installation period.'
  },
  {
    title: 'Regulator reviews modernization milestones', publisher: 'Regional Energy Office', date: '2026-09-23', url: 'https://example.com/regulator-milestones',
    text: 'The Regional Energy Office confirmed that Aurora Grid submitted its phase-one milestone report on time. The filing states that switching-equipment replacement is expected to finish by March 2027. The office noted that the projected reliability benefit applies to about 240,000 customers in the North and Harbor districts. The office will review customer-interruption notices before final commissioning.'
  },
  {
    title: 'Residents ask for clearer outage notices', publisher: 'Harbor Ledger', date: '2026-09-25', url: 'https://example.com/harbor-ledger',
    text: 'Aurora Grid plans to complete its first modernization phase by March 2027, according to the utility and a regulatory filing. Resident groups welcomed the expectation of shorter outages for 240,000 customers but asked for earlier notice of scheduled overnight work. The utility said it will publish installation windows before each district is switched over.'
  }
];

const sourceList = document.querySelector('#source-list');
const sourceTemplate = document.querySelector('#source-template');
const question = document.querySelector('#question');
const formError = document.querySelector('#form-error');
const report = document.querySelector('#report');
const dialog = document.querySelector('#evidence-dialog');
let latestResult;

function addSource(data = {}) {
  const node = sourceTemplate.content.cloneNode(true);
  const card = node.querySelector('.source-editor');
  for (const [name, value] of Object.entries(data)) card.querySelector(`.source-${name}`)?.setAttribute('value', value);
  if (data.text) card.querySelector('.source-text').value = data.text;
  card.querySelector('.remove-source').addEventListener('click', () => { card.remove(); updateSourceNumbers(); });
  sourceList.append(card); updateSourceNumbers();
}
function updateSourceNumbers() { sourceList.querySelectorAll('.source-editor').forEach((card, index) => { card.querySelector('.source-number').textContent = `Source ${String(index + 1).padStart(2, '0')}`; card.querySelector('.remove-source').hidden = sourceList.children.length === 1; }); }
function getSources() { return [...sourceList.querySelectorAll('.source-editor')].map((card) => ({ title: card.querySelector('.source-title').value, publisher: card.querySelector('.source-publisher').value, date: card.querySelector('.source-date').value, url: card.querySelector('.source-url').value, text: card.querySelector('.source-text').value })); }
function showError(message = '') { formError.hidden = !message; formError.textContent = message; }
function escapeHtml(value) { const node = document.createElement('div'); node.textContent = String(value); return node.innerHTML; }
function formatStatus(status) { return ({ verified: 'Cross-supported', supported: 'Source-supported', disputed: 'Disputed', insufficient: 'Insufficient' }[status] || status); }

function render(result) {
  latestResult = result; report.hidden = false;
  document.querySelector('#brief-question').textContent = result.question;
  document.querySelector('#generated-at').textContent = `Generated ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(result.generatedAt))}`;
  document.querySelector('#groundedness').textContent = `${result.groundedness}/100`;
  document.querySelector('#sources-reviewed').textContent = result.sources.length;
  document.querySelector('#source-mix').textContent = `${result.sourceMix} independent publisher${result.sourceMix === 1 ? '' : 's'}`;
  document.querySelector('#claim-count').textContent = result.claims.length;
  document.querySelector('#summary').textContent = result.summary;
  document.querySelector('#risk-flags').innerHTML = result.riskFlags.map((flag) => `<li>${escapeHtml(flag)}</li>`).join('');
  document.querySelector('#claims').innerHTML = result.claims.map((claim) => `<button class="claim-card" data-claim="${claim.id}" type="button"><span class="claim-index">${claim.id.split('-')[1].padStart(2, '0')}</span><span class="claim-text">${escapeHtml(claim.text)}</span><span class="claim-footer"><span class="status ${claim.status}">${formatStatus(claim.status)}</span><span>${claim.citations.length} citation${claim.citations.length === 1 ? '' : 's'} <b>→</b></span></span></button>`).join('');
  document.querySelector('#agent-log').innerHTML = result.agentLog.map((item) => `<article class="agent-card"><div><span class="agent-icon">${item.agent[0]}</span><strong>${escapeHtml(item.agent)}</strong></div><span class="agent-state ${item.state === 'attention' ? 'attention' : 'done'}">${item.state === 'attention' ? 'Review' : 'Complete'}</span><p>${escapeHtml(item.detail)}</p></article>`).join('');
  document.querySelectorAll('.claim-card').forEach((button) => button.addEventListener('click', () => openEvidence(button.dataset.claim)));
}
function openEvidence(id) {
  const claim = latestResult.claims.find((item) => item.id === id); if (!claim) return;
  document.querySelector('#dialog-claim').textContent = claim.text;
  document.querySelector('#citation-list').innerHTML = claim.citations.map((citation, index) => `<article class="citation"><div class="citation-number">${index + 1}</div><div><h3>${escapeHtml(citation.title)}</h3><p class="citation-meta">${escapeHtml(citation.publisher)}${citation.date ? ` · ${escapeHtml(citation.date)}` : ''}</p><blockquote>${escapeHtml(citation.excerpt)}</blockquote>${citation.url ? `<a href="${escapeHtml(citation.url)}" target="_blank" rel="noreferrer">Open source ↗</a>` : ''}</div></article>`).join('');
  dialog.showModal();
}
async function runResearch() {
  showError(); const button = document.querySelector('#run-research'); button.disabled = true; button.querySelector('span').textContent = 'Reviewing sources…';
  try {
    const response = await fetch('/api/research', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: question.value, sources: getSources() }) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Could not run the evidence review.'); render(data);
  } catch (error) { showError(error.message); } finally { button.disabled = false; button.querySelector('span').textContent = 'Run evidence review'; }
}
function loadDemo() { question.value = 'What do the supplied sources say about the Aurora Grid modernization timeline and its expected customer impact?'; sourceList.innerHTML = ''; demoSources.forEach(addSource); updateCount(); showError(); runResearch(); }
function updateCount() { document.querySelector('#question-count').textContent = `${question.value.length} / 500`; }

question.addEventListener('input', updateCount);
document.querySelector('#add-source').addEventListener('click', () => addSource());
document.querySelector('#load-demo').addEventListener('click', loadDemo);
document.querySelector('#run-research').addEventListener('click', runResearch);
document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
document.querySelector('#copy-brief').addEventListener('click', async (event) => { if (!latestResult) return; const text = `${latestResult.question}\n\n${latestResult.summary}\n\n${latestResult.claims.map((claim) => `- [${formatStatus(claim.status)}] ${claim.text}`).join('\n')}`; await navigator.clipboard.writeText(text); event.currentTarget.textContent = 'Copied'; setTimeout(() => { event.currentTarget.textContent = 'Copy brief'; }, 1500); });
loadDemo();
