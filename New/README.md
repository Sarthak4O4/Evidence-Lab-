# Evidence Lab

An auditable multi-agent research and fact-verification workspace. It is intentionally **evidence-first**: it takes a research question plus pasted source text, extracts relevant statements, compares them across sources, and makes the supporting excerpts visible.

## What works today

- A three-stage agent workflow: Researcher → Fact-checker → Editor.
- Source-packet editing: title, publisher, date, optional link, and quoted text.
- Claim ledger with source-supported, cross-supported, and disputed statuses.
- Citation modal with the exact evidence excerpts behind every claim.
- A deterministic groundedness score and visible review flags.
- Copyable research brief and a polished responsive interface.
- Built-in demo data so it is useful immediately, without API keys or a vendor dependency.

## Run it

Requires Node.js 18 or newer.

```powershell
npm test
npm run check
npm start
```

Open `http://127.0.0.1:4173`.

## Design choices

This MVP does not pretend that an LLM's confidence is verification. It only emits claims that are extracted from the source packet; every claim links to an excerpt. Cross-source overlap earns a stronger status, while mechanically incompatible numbers mark a claim as disputed. The audit trail presents concise task summaries rather than private chain-of-thought.

## Next production upgrades

1. Add an explicit, opt-in search connector that saves fetched pages and metadata into the source packet.
2. Add a retrieval store (SQLite FTS or Qdrant) for large document libraries.
3. Use a structured LLM extractor with a JSON schema, retaining this deterministic verifier as a backstop.
4. Add publisher/domain diversity, source-date, and citation-entailment metrics.
5. Add accounts, encrypted project storage, reviewer approvals, and exportable reports.

## Project map

- `server.js` — secure local static server and `/api/research` endpoint.
- `src/research.js` — source validation, extraction, verification, and scoring engine.
- `public/` — responsive workspace UI.
- `test/research.test.js` — engine behavior tests.
