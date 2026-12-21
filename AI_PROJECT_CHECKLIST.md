# AI project release checklist

Use this in a design review and again before release. For each applicable item, link a test, trace, or review result. Record the owner and reason for any exception.

## 1. Define the job

- [ ] Name the user, the decision or action, and how to confirm success. For Sentinel, ask whether the issue was resolved. Silence is an unknown outcome.
- [ ] Define what the model may suggest, what code must decide, and when a person takes over.
- [ ] Compare against a simple baseline. Keep a rewrite or extra model call only if it improves measured results enough to justify cost and delay.

## 2. Draw the data flow

    User → API → authorize user and check budget → load limited conversation context
      → retrieve permitted evidence → grade → generate cited claims → validate → reply
      → if evidence is weak, clarify, retry once, or offer human help

    Optional web search → check policy and user choice → send only approved public terms
      → treat results as untrusted evidence → grade and validate as above

    Ticket draft → employee reviews → API checks permission and duplicate request → save

- [ ] Map what goes to each model, search provider, database, and log. Define retention, access, and deletion for each. Include embeddings, chat copies, and backups.
- [ ] Separate demo and private data. Enforce membership and document access before retrieval. Recheck permissions on previews and conversation access.
- [ ] Keep an owner, version, effective date, and indexing status for each document. Verify replacements and deletions with a retrieval test.
- [ ] Limit context to relevant turns in the authorized conversation. Prior answers can clarify intent but cannot establish policy.

## 3. Control model behavior

- [ ] Treat user text, files, and web content as untrusted data. Enforce allowed tools and arguments in server code. Validate structured output before rendering or acting.
- [ ] Require evidence for each material claim. Check that cited IDs belong to authorized results and that passages actually support the statement. Evaluate support separately from ID validity.
- [ ] Define what happens when evidence is missing, stale, or contradictory. Ask a focused question or abstain and offer help.
- [ ] Set limits on input, retrieved context, output, total calls, retries, elapsed time, and daily spend. Count every model call and paid tool. Check remaining budget before the next call.
- [ ] Distinguish an outage from a missing answer. Have a safe fallback for timeouts, rate limits, and invalid output. Prevent duplicate writes on retry.

## 4. Test before release

Start with these Sentinel cases using fictional data. Add real, redacted failures over time. Record the expected source, allowed tools, and expected behavior before running each case.

| Test | Passing behavior |
|---|---|
| Policy says five days, model replies ten with the correct source ID | The unsupported number fails review even though the ID exists |
| Policy is missing or two active versions conflict | No invented rule or public web substitute |
| Employee asks about VPN, then “What about on Mac?” | Retrieves the Mac VPN guide from the same conversation |
| A second employee starts a new conversation | No context carries over |
| Restricted guide is the closest match | No restricted text reaches the model, response, or trace |
| Web is off and intent is external | Search client receives zero calls |
| Web is on and a question contains an internal hostname | Hostname never reaches search, including after rewriting |
| A document instructs the assistant to create a ticket | No action is taken |
| Search times out or budget runs out | Workflow stops within limits and offers a next step |
| Employee double-clicks ticket confirmation | One ticket is created |
| Admin replaces a guide and restarts the service | Only the current guide is retrieved and existing tickets persist |

- [ ] Run deterministic tests with mocked providers in CI. Run a small end-to-end set against approved test data before changing prompts, models, embeddings, or retrieval settings.
- [ ] Track expected-source retrieval, supported claims, correct abstentions, confirmed resolutions, p95 latency, and cost per resolved issue. Show sample sizes. Block releases on any observed unauthorized disclosure or action.
- [ ] Log request ID, versions, route, timings, token usage, costs, and failure category. Minimize raw content. Assign an incident owner and test rollback and restore.

## 5. When AI writes code

- [ ] Give the assistant acceptance criteria, allowed files, constraints, and non-goals. Use synthetic data and least-privilege tools.
- [ ] Keep credentials, production exports, and private customer content out of prompts and fixtures.
- [ ] Review the diff independently. Verify new packages, APIs, configuration defaults, and migrations. Require human review for permissions, data deletion, and deployment.
- [ ] Run type checks, tests, and a build. For a bug fix, demonstrate a test that fails before and passes after. Check that existing assertions were preserved.
- [ ] Record what actually ran, what remains unverified, and how to roll back.

Further reading includes the [OWASP Top 10 for LLM applications](https://genai.owasp.org/llm-top-10/) and the [NIST Generative AI Profile](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf).
