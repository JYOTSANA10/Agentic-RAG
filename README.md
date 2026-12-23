# Sentinel IT Copilot

Employees can ask questions about internal guides, inspect citations, follow troubleshooting steps and hand an unresolved issue to IT. Administrators manage the shared library, review knowledge gaps and handle tickets. This is a single-workspace experiment. Every enrolled employee can query the shared library.

[Implementation and QA report](IMPLEMENTATION_STATUS.md) · [Deployment and rollback](DEPLOYMENT.md) · [Preview](qa/screens/home-1366.png)

## Architecture and answer flow

React and Vite serve the employee and admin screens. Express authenticates requests, checks roles and ownership, and records conversations, feedback, ticket history, document state and audit events in SQLite through Prisma.

1. A LangGraph workflow routes greetings and context questions directly, uses relevant conversation history for follow-ups and requests clarification when needed.
2. Local Xenova embeddings retrieve passages from Pinecone or an isolated SQLite demo library. The first use may download model files. The workflow can rewrite a query and retry.
3. Groq processes prompts including relevant history and excerpts. Optional web fallback can send queries to Tavily when enabled. Only use content approved for these providers.
4. Evidence checks gate citations and the final answer. A missing source or provider error can prevent a response. Review the linked excerpt before acting. The UI shows progress and then checked text.
5. Employees review and submit a ticket draft. IT can comment, update status and record a resolution. Earlier messages and tickets remain accessible to their owners.

The workflow budgets up to eight model calls, estimates against 15,000 tokens and signals cancellation after 30 seconds. These are per-run controls. In-flight work and provider billing can exceed estimates.

## Registration

Anyone with a verified email can join the default experiment and query all shared guides. Use sample content only. For a private workspace, configure SIGNUP_DOMAIN before starting. On Render set RESEND_API_KEY and OTP_FROM in the service environment. Local .env changes do not configure Render. Use a verified sender authorized to deliver to your intended recipients.

## Local setup in PowerShell

Use Node.js 22+ with npm (tested on Node 24). Run from the repository root. For existing data, **back up before schema changes** using [the upgrade procedure](DEPLOYMENT.md).

```powershell
npm.cmd install
if (!(Test-Path packages/backend/.env)) { Copy-Item .env.example packages/backend/.env }
```

Edit the backend .env before starting. Keep secrets out of the browser and Git.

| Setting | Purpose |
|---|---|
| JWT_SECRET | Unique random signing secret of at least 32 characters |
| SENTINEL_DB_URL | SQLite file URL. Local default file:./dev.db resolves under packages/backend/prisma. DATABASE_URL does not select the file. |
| SENTINEL_DEMO | Set true only for a separate demo file as described below |
| ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME | Optional first admin. Use a strong password and remove bootstrap credentials after creation. Existing accounts are left unchanged. |
| SIGNUP_DOMAIN | Blank or unset allows anyone who verifies their email to join the shared experiment. Set an exact domain without @ to restrict access, or closed to disable enrollment. Demo mode accepts all domains. |
| RESEND_API_KEY, OTP_FROM | Resend key and verified sender for registration and recovery. Codes are never printed. OTP_LOCAL has been removed. |
| GROQ_API_KEY, GROQ_MODEL | Key and an available chat model for AI responses |
| PINECONE_API_KEY, PINECONE_INDEX_NAME, PINECONE_NAMESPACE | Private library requires a 384-dimensional cosine index. Keep namespace paired with its database. |
| TAVILY_API_KEY | Optional web lookup |
| NODE_ENV, HOST, PORT, FRONTEND_URL | Development, loopback, 3001 and the allowed frontend origin. Set HOST explicitly for network deployments. |

### Isolated demo

For a public walkthrough use the labelled interactive example on the homepage. It uses scripted examples. For authenticated testing set SENTINEL_DEMO=true and SENTINEL_DB_URL to an absolute URL such as file:C:/sentinel/demo-northstar.db in an existing folder. Choose a fresh demo-*.db file. Configure admin bootstrap before the commands below. Sign in as admin and choose **Knowledge Base → Load sample documents** to index 12 fictional Northstar guides. Keep private documents out of this workspace. Live chat still needs Groq and employee enrollment needs email delivery.

### Build and run

```powershell
npm.cmd run db:push -w packages/backend
npm.cmd run build
npm.cmd test -w packages/backend
Push-Location packages/backend
node scripts/create-admin.mjs
node dist/index.js
Pop-Location
```

Open http://127.0.0.1:3001/ and check /api/health. For hot reload, run `npm.cmd run dev:frontend` at the root in another terminal and use http://localhost:5173/. For backend development use `npm.cmd run dev:backend` in place of the compiled server. Stop the server before regenerating Prisma on Windows.

## Testing and troubleshooting

On 23 December 2026, all 116 backend tests passed. The [live evaluation](IMPLEMENTATION_STATUS.md#23-dec-2026-results) passed 19 of 44 cases across three model configurations. The report separates provider errors from answer quality issues and includes a slower Qwen recheck. That score predates the [later fixes](IMPLEMENTATION_STATUS.md#fixes-after-the-23-dec-run). A full rerun is pending.

See [QA commands and results](IMPLEMENTATION_STATUS.md) for browser, storage, lint and provider tests. If login records appear missing, stop and confirm the database path, mount and backup. If verification fails, check sender verification, domain and delivery settings. Request a fresh code after a restart. For missing answers, inspect document status and namespace, then audit outcomes, model availability and quota. Re-upload legacy documents lacking retained text only after preserving their originals. On Render the default file:./dev.db can run on temporary storage for experiments. Redeploys or restarts may erase all local records. Docker initializes a missing file and refuses to migrate an incompatible existing database. For production configuration follow [DEPLOYMENT.md](DEPLOYMENT.md).
