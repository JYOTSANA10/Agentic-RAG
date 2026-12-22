# Sentinel upgrade and rollback

This release candidate has been tested locally. Production changes need separate authorization.

## Render experiment with the original SQLite path

If SENTINEL_DB_URL is unset or file:./dev.db, the container uses /app/packages/backend/prisma/dev.db. Without a disk this is temporary storage. A new container can start with an empty database. Export records you need before deploying. Never rely on this mode for durable accounts, chats or tickets. Explicit absolute paths still require a mount on Render. If the default location is mounted, missing-file protection applies there too.

For public experiments leave SIGNUP_DOMAIN blank and configure RESEND_API_KEY and OTP_FROM on Render. Every verified user can query shared guides. Set an exact domain or closed before loading private content.

## Preserve existing data

1. Stop writes. Record the deployed revision, actual SQLite path, document namespace, index, embedding model and counts by entity. Securely back up the closed database with any journal, WAL and SHM files, source documents and corresponding vector data. Verify a restore on a separate machine or path. If the live disk is ephemeral, export before restarting or redeploying. See [Render disk behavior](https://render.com/docs/disks).
2. Rehearse on a restored copy. Set SENTINEL_DB_URL to its absolute file URL. Use an isolated vector namespace and matching copy for testing. Setting DATABASE_URL alone has no effect. Never initialize over missing records.
3. Follow the README install and build procedure. Run `npm.cmd run db:push -w packages/backend` before starting. The preparation script adds a nullable unique Ticket.messageId link to older tables. Prisma synchronizes session versions, pinned chats, feedback and resolution fields, document text and indexing state, audit outcomes and token accounting, TicketEvent and GapReview. Legacy audit rows remain labelled legacy. History and source text cannot be reconstructed automatically. Stop on warnings about data loss. Never force reset.
4. Compare all counts, check an existing login, history, tickets, citations and retrieval after a restart. Verify the document index against its namespace. Resolve any discrepancies before upgrading the original store.

## Single-instance deployment checklist

- Use one writable instance. Configure the README settings as runtime secrets, NODE_ENV=production, HOST=0.0.0.0, the public HTTPS FRONTEND_URL, a restricted SIGNUP_DOMAIN and SENTINEL_DEMO=false. Use the service port. Keep TLS and proxy settings consistent.
- Mount persistent storage, for example /var/data with SENTINEL_DB_URL=file:/var/data/sentinel.db. On Render the startup guard checks for a separate mount. A mount check cannot establish backup quality or retention. For an intentionally empty installation only, set INITIALIZE_STORE=yes for the first boot and remove it immediately. Otherwise restore the existing file first.
- The Docker entrypoint checks storage and compares existing schemas without migrating them. It initializes the schema and optionally bootstraps an admin only for a new file. For an existing compatible database use the separate admin script if needed. Validate in staging before rollout. Remove bootstrap secrets once login succeeds.
- Verify health, OTP delivery and reset, role separation, upload and retrieval, source preview, ticket lifecycle, audit outcomes, and persistence through restart and redeploy. Monitor failed indexing, quota errors, latency and backups. Multiple instances require shared storage, rate limits and OTP state. Consider managed PostgreSQL before scaling.

## Rollback

Stop writes, preserve a snapshot of the failed state and reconcile new records since upgrade. Restore the previous code, configuration, database snapshot and paired vector namespace together. Verify counts, login, retrieval and ticket history before reopening traffic. Keep the failed snapshot for reconciliation. Do not point the old application at an unverified upgraded file.
