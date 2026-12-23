# Sentinel implementation log

Baseline f870222. No production changes. TypeScript builds and 96 tests passed before editing. The greeting graph averaged 8.50 and 4.34 ms over two batches of 20. Windows Node 24, Express 4.22, Prisma 5.22, Pinecone 3.0.3, LangGraph 0.2.74, Transformers 2.17.2, Groq SDK 1.6, Vite 5.4, React 18.3, router 6.30, TypeScript 5.9 and Vitest 2.1.9.

## Audit and acceptance checklist

| Area and affected paths | Observed behavior and cause | Change and verification target | Regression risk |
|---|---|---|---|
| Prisma schema, server, Docker, scripts | Fixed file path ignores deployment config. Local records exist. No evidence of a mounted Render volume or of a reset script. | Require deliberate durable path on Render. Reopen the same isolated file after restart and verify all entities. | Accidentally starting an empty file |
| ingestion, documents, pinecone | Vectors precede DB insert, races and partial failures. Admin counts rows. Original file discarded. | Reserve hash first, retain text, exclude incomplete rows, inspect and repair vectors, exercise all formats. | Deletes and replacements across stores |
| rag, chat, runtime | Empty and unrelated guides have same retry path. Provider errors collapse into no result. Graph compiled each request. | Distinct outcomes, shared graph, scoped memory, consistent passages and citation rejection. Test follow-ups, failures and opt-in web. | Wrong topic, stale status, unverified statements |
| auth, middleware, API client | Local code logging, no reset, no password revocation. Shared registration grants access. | Remove code logging. Separate recovery codes, invalidate old sessions, restrict registrations, verify ownership. | Existing account compatibility |
| Home, auth pages, App, CSS | Incomplete navigation, demo and disclosure. | Preserve hero and simulate only explicit samples. Verify keyboard, links and seven sizes. | Mobile clipping |
| ChatPage, MessageBubble | No cancel, edits, rating reasons or guided steps. History and traces mixed. | Abort and retry, scoped history controls, sourced guidance and explicit confirmations. | Duplicate writes and cross-chat display |
| tickets API, modal and queue | Free transitions, no history or reopening, unstructured draft. | Enforce role and transition checks, editable known facts, comments and resolution feedback. | Concurrent transitions |
| admin and audit | Page-only metrics and ambiguous none bucket. Empty during load. | Count full outcomes, actual ratings and confirmations, filters, normalized gaps and review action. | Legacy data misclassified |
| QA and delivery | Manual cases only, no lint or browser harness. | Isolated repeatable measurements, reports, migration notes and walkthrough. | Confusing fixture and provider accuracy |

## Delivery review · 22 December 2026

Local candidate only. Builds, deterministic checks and a disposable restart passed. The live evaluation remains incomplete in quality and the production persistence configuration is unknown. Keep the existing deployment unchanged until the release checks below pass.

### Checklist and review findings

- **Completed locally, phases 0–1** — audited startup, storage, ingestion and workflow. The old hardcoded path could select an unexpected file. No proof of production data loss. Added a startup guard and explicit initialization, hash reservation, retained text, failure states, retry and search eligibility. A PDF cross-reference error appeared after other uploads. The bundled parser version and a fresh typed array fixed the fixture. The graph is reused and distinguishes provider failure, weak evidence and web-disabled outcomes.
- **Implemented, phases 2–4** — landing walkthrough, domain gate, registration and reset codes, session revocation, account pages, conversation controls, cancellation, retry, feedback, source excerpts and guidance. Resizing exposed a sidebar breakpoint problem. Fixed and repeated the viewport suite. A simulated homepage is available without credentials. No authenticated guest account is provisioned. No unverified contact links added.
- **Implemented, phases 5–7** — editable ticket review, comments, lifecycle checks and events, resolution and reopening, admin filters, analytics, gap review and sample corpus. Previously status changes lacked transition history and metrics depended on the current page. Aggregations now use the full dataset. Suggestions and topic grouping remain heuristic. Notifications by email remain outstanding.
- **Partial, phase 8** — request budgets, cancellation, rate limits, role and owner checks, log redaction and failed indexing recovery. OTP and rate limits are process-local. Redaction is best effort and existing records retain their original content. Review retention, access scope and concurrent operations before wider use.
- **Partial, phases 9–11** — code review, responsive walkthrough and regression checks performed by the same implementer. Screenshots and automated checks cover major views. Full manual accessibility and usability review across browsers, every edge case and independent sign-off remain open.
- **Documented, phase 12** — [installation and configuration](README.md), [migration, backup, release checklist and rollback](DEPLOYMENT.md), results and continuation below.

### Metrics

Total questions exclude legacy and conversational outcomes. Unanswered counts explicit unanswered outcomes. Provider failures have their own counter. Helpful percentage uses rated messages only. Confirmed self-service counts sourced messages marked resolved without a ticket linked to that message. A ticket linked elsewhere can affect interpretation. Open includes in-progress tickets. Mean response uses all counted questions. Mean retrieval uses nonzero retrieval durations.

### Verification

| Run | Passed | Failed | Skipped | Not executed or limitations |
|---|---:|---:|---:|---|
| Backend Vitest, eight files, 23 Dec | 116 | 0 | 0 | 0. Includes nine journey tests, simulated dependencies and expected timeout test |
| TypeScript and production builds | 2 | 0 | 0 | 0 |
| Selected ESLint correctness rules, source files | 48 | 0 | 0 | 0 within scope. No comprehensive style or security audit |
| Process restart and ingestion scenario | 1 | 0 | 0 | 0 within local scenario |
| Chrome layout checks | 126 | 0 | 0 | 0 within matrix. One shared browser journey, simulated Resend and model |
| Full live AI suite, 23 Dec | 19 | 25 | 0 | 0. Three model configurations, detailed below |
| Qwen recheck, 23 Dec | 6 | 3 | 0 | 35 outside subset. Includes four context turns |
| Full live AI suite, 21 Dec | 14 | 30 | 0 | 0 |
| Targeted live follow-ups, 22 Dec | 4 | 0 | 0 | 40 outside subset |

Restart reopened the same temporary SQLite file in a new Node process and checked login, history, tickets, audit, documents and retrieval with real local embeddings. Exercised TXT, Markdown, DOCX, PDF, duplicate, empty, unsupported, oversized, replacement, delete and non-retrieval, failed indexing and retry. Live Pinecone, mail delivery, Docker, backup restoration and Render redeployment were not executed. Missing verified delivery settings, lack of a designated disposable external index and no authorization for production changes prevent end-to-end release validation. Public health returned HTTP 200 only.

Chrome covered 18 screens at 360×800, 390×844, 768×1024, 1024×768, 1366×768, 1440×900 and 1920×1080. No reported root overflow, browser errors or failed HTTP checks. The harness exercises API handlers with a test server. It does not reproduce production middleware or proxy settings.

[Home](qa/screens/home-1366.png) · [Mobile chat](qa/screens/chat-390.png) · [Ticket review](qa/screens/ticket-review-1366.png) · [Overview](qa/screens/overview-1366.png) · [Knowledge gaps](qa/screens/Knowledge-Gaps-1366.png) · [All 36 screenshots](qa/screens/)

### Live AI and performance

[Cases](qa/cases.json) · [Latest results](qa/results.json) · [21 Dec baseline](qa/results-2026-12-21.json) · [22 Dec follow-ups](qa/followups.json)

#### 23 Dec 2026 results

**19 of 44 passed (43.2%).** All 44 cases ran. Of 25 failures, five hit rate limits, 16 returned `model_unavailable` and four missed other expectations. The application groups several errors, including empty model replies, under `model_unavailable`. The audit data cannot establish whether the provider was offline.

| Assigned model | Cases | Passed | Rate limited | Model unavailable | Other failures |
|---|---|---:|---:|---:|---:|
| qwen/qwen3.8-27b | 1–18 | 12 | 5 | 0 | 1 |
| openai/gpt-oss-120b | 19–31 | 5 | 0 | 6 | 2 |
| openai/gpt-oss-20b | 32–44 | 2 | 0 | 10 | 1 |

Cases 8, 19 and 41 withheld answers because citations were missing. Case 30 classified the laptop price question as company policy and omitted the expected IT handoff. The 44 cases averaged 1,280 ms including errors, with 117 recorded calls and 61,826 reported tokens. Failed requests may have incomplete usage data.

**[Separate Qwen recheck](qa/recheck-qwen.json)** — Waiting at least 61 seconds between turns eliminated throttling in this nine-turn sample. Four context turns passed. Of the five formerly throttled cases, 13 and 16 passed. Case 9 selected technical troubleshooting instead of IT support, 14 cited other guides instead of the escalation guide, and 18 withheld the MFA answer. These results do not replace the first-pass scores.

#### Fixes after the 23 Dec run

- **Empty GPT-OSS replies.** Replaying six cases logged as `model_unavailable` showed HTTP 200 with an empty reply in five. Hidden reasoning had used the 128-token limit. GPT-OSS requests now get 512 extra tokens, short checks use low reasoning effort and empty replies are logged as `model_empty`.
- **Unsafe MFA answer.** Once replies were no longer empty, case 43 advised approving an unexpected Duo prompt, citing the VPN guide. Questions about sign-in prompts the user did not start now get fixed guidance not to approve and to report to IT, citing the MFA guide when found. This route uses no model calls. Detection is pattern-based and can miss unusual wording.
- **Partial retest.** Before the MFA fix, 14 GPT-OSS cases (20–23, 34, 36–44) went from 1 to 5 passes with no empty replies. Case 43 passed after it. Single runs, not comparable to a full score. 19 of 44 remains the latest full result. Missing citations, false-premise questions and some intent and source mismatches remain open.

#### 23 Dec 2026 evaluation method

The live harness uses the compiled chat route, 12 fictional Northstar guides, local embeddings, Groq and optional Tavily lookup. The 44 case definitions and scoring checks are unchanged from commit c1c3931. A pass requires the expected intent, route, source, required phrase, absence of prohibited text, expected ticket offer and no provider error. These checks can reject valid paraphrases or miss inaccurate claims.

An initial attempt stopped after ten cases when repeated throttling disrupted the conversation. None of those answers count toward the rerun. Each available model reported a 100-request allowance, and a single chat turn can use several requests. The fresh run assigned cases 1–18 to the configured Qwen model, 19–31 to GPT-OSS 120B and 32–44 to GPT-OSS 20B before scoring. All linked turns stayed together. Each row identifies its assigned model, including direct replies that used no model calls. The harness pauses between cases using observed token usage and provider headers. Waits are excluded from response timings.

The groups have different questions, so their scores cannot rank the models. The combined result covers the application across three model configurations. A full single-model comparison still requires sufficient quota.

#### Earlier runs

- The 21 Dec run had 21 rate limits and four model availability errors. Among the other 19 turns, intent matched 17/19 and escalation matched 14/19. Cases 3, 4 and 8 offered escalation too readily. Case 9 also chose troubleshooting over IT support. Case 18 routed an MFA policy question to IT and withheld the expected answer. After this run, sourced help moved optional escalation behind “Still need help” and the evaluator began checking the visible action.
- Eight of nine non-provider-error internal cases returned the required text and expected document name. Eight of eight sourced answers cited the expected document. These are text and source checks. Full factual correctness and claim-level citation support still need human grading. The missing-policy refusal was appropriate (1/1), both disabled-web checks passed and the live-status case avoided asserting current availability from snippets. Small samples limit interpretation.
- The separate leave conversation passed 4/4 including three follow-ups. The fictional guides specify five earned days carried forward, no sick leave carry-forward, eight sick days and 18 earned days annually.
- The full run averaged 973 ms including failures, with 83 model calls and 28,695 recorded tokens. Failed calls may have incomplete usage. No comparable pre-change provider run. Two batches of 20 local greetings averaged 8.50/4.34 ms before graph caching and 5.34/3.66 ms after. Too noisy for a general speed claim. Local indexing took 1.66 s for 12 guides. First retrieval in another process took 815 ms, then 12, 17 and 26 ms. All four starter queries ranked their intended guide first.

### Continuation

1. Use the README prerequisites and stop any process locking Prisma. Keep the private development database unchanged. In a new PowerShell session from the project root run the following against disposable filenames only. Chrome and cached or downloadable embeddings are required.

```powershell
$qa = Join-Path $env:TEMP 'sentinel-qa'
npm.cmd install --prefix $qa --no-audit --no-fund --ignore-scripts playwright-core@1.55.0 eslint@9 @typescript-eslint/parser@8
$env:NODE_PATH = Join-Path $qa 'node_modules'
$env:SENTINEL_DEMO = 'true'
$env:SENTINEL_DB_URL = 'file:' + ($qa.Replace('\','/')) + '/demo-workspace.db'
npm.cmd run db:push -w packages/backend
npm.cmd run build
npm.cmd test -w packages/backend
$env:NODE_ENV = 'test'
node qa/lint.cjs
node qa/storage.cjs
node qa/browser.cjs
```

2. Archive existing results before rerunning. With provider capacity and approved synthetic prompts only, use a fresh demo-eval.db. The commands consume provider quota and replace the corresponding JSON reports.

```powershell
$env:SENTINEL_DB_URL = 'file:' + ($qa.Replace('\','/')) + '/demo-eval.db'
npm.cmd run db:push -w packages/backend
node qa/live.cjs --followups
node qa/live.cjs --cohorts
node qa/live.cjs --recheck-qwen
```

Omit `--cohorts` to use only the configured model for all 44 cases. Both full-suite modes write to `qa/results.json`. The recheck uses the configured model and writes to `qa/recheck-qwen.json`. Set GROQ_MODEL to qwen/qwen3.8-27b to reproduce the reported assignments. Check the available provider quota first.

3. Inspect MFA classification, prior troubleshooting context and ticket offers against original expectations. Grade every answer against its passage. Retest web opt-in, adversarial files and conflicting evidence. Exercise concurrency, cancellation and duplicate writes. Regeneration creates another exchange. Cancellation may leave embedding work running. Passage previews use retained text, with no original page rendering.
4. Test real mail and a separate Pinecone namespace in staging. Verify reconciliation after interrupted replacements and deletion, including orphan vectors. Cross-store writes are not atomic. Then follow the deployment rehearsal and rollback checklist with authorization. No production upgrade has been attempted.

### Five-minute walkthrough

Prepare separate employee and admin sessions, a seeded demo library and working model credentials.

- **0:00–0:40** Show the labelled landing example and sign in as an employee.
- **0:40–1:40** Ask “Can I carry forward unused leave?” then “Does that apply to sick leave too?” Open the leave guide and check both rules.
- **1:40–2:40** Ask “Wi-Fi still disconnects after restarting my laptop. Can you help me create an IT ticket?” Review suggested checks and record what actually happened.
- **2:40–3:25** Review the ticket summary, edit missing details, confirm submission and open the activity history.
- **3:25–4:25** Switch to IT Tickets, move the ticket into progress, comment and record a sample resolution. Show the employee feedback and reopen options.
- **4:25–5:00** Ask about an absent maternity policy. Open Knowledge Gaps, inspect the example and explain when to mark it addressed.

### File inventory

M indicates modified. ?? indicates added locally. Screenshot variants are grouped.

```text
 M .dockerignore
 M .env.example
 M .gitignore
 M DEPLOYMENT.md
 M Dockerfile
 M README.md
 M docker-compose.yml
 M packages/backend/package.json
 M packages/backend/prisma/schema.prisma
 M packages/backend/scripts/create-admin.mjs
 M packages/backend/scripts/prepare-db.mjs
 M packages/backend/src/__tests__/auth.test.ts
 M packages/backend/src/__tests__/journey.test.ts
 M packages/backend/src/__tests__/workflow.test.ts
 M packages/backend/src/api/audit.ts
 M packages/backend/src/api/auth.ts
 M packages/backend/src/api/chat.ts
 M packages/backend/src/api/documents.ts
 M packages/backend/src/api/health.ts
 M packages/backend/src/api/ingest.ts
 M packages/backend/src/api/middleware/auth.ts
 M packages/backend/src/api/middleware/errorHandler.ts
 M packages/backend/src/api/tickets.ts
 M packages/backend/src/index.ts
 M packages/backend/src/rag/nodes.ts
 M packages/backend/src/rag/workflow.ts
 M packages/backend/src/services/ingestion.ts
 M packages/backend/src/services/openai.ts
 M packages/backend/src/services/otp.ts
 M packages/backend/src/services/pinecone.ts
 M packages/backend/src/services/prisma.ts
 M packages/backend/src/services/runtime.ts
 M packages/frontend/index.html
 M packages/frontend/src/App.tsx
 M packages/frontend/src/api/admin.ts
 M packages/frontend/src/api/chat.ts
 M packages/frontend/src/api/client.ts
 M packages/frontend/src/api/tickets.ts
 M packages/frontend/src/components/TicketQueue.tsx
 M packages/frontend/src/components/chat/MessageBubble.tsx
 M packages/frontend/src/components/chat/TicketsModal.tsx
 M packages/frontend/src/index.css
 M packages/frontend/src/pages/AdminPage.tsx
 M packages/frontend/src/pages/ChatPage.tsx
 M packages/frontend/src/pages/Home.tsx
 M packages/frontend/src/pages/LoginPage.tsx
 M packages/frontend/src/pages/RegisterPage.tsx
?? IMPLEMENTATION_STATUS.md
?? packages/backend/scripts/storage.cjs
?? packages/backend/scripts/sync.cjs
?? packages/backend/src/services/demo.ts
?? packages/frontend/public/sentinel.svg
?? packages/frontend/src/components/TicketActivity.tsx
?? packages/frontend/src/links.ts
?? packages/frontend/src/pages/Account.tsx
?? qa/browser.cjs
?? qa/cases.json
?? qa/followups.json
?? qa/lint.cjs
?? qa/live.cjs
?? qa/results.json
?? qa/storage.cjs
?? qa/screens/*.png (36)
```
