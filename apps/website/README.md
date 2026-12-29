# MARS website and organizer CRM

ChatGPT Sites version 47 (7b63fe3) is the import baseline. Its source history remains in zonzujiro/mars. The live bucket is external. A Git checkout cannot restore the CRM.

[Compare the import with deployed Sites v53](../../docs/website/sites-v53.md) before cutover.

## Independent releases

Use Node 26.15.1. Keep the website and CRM together because the existing Worker serves both. KPK lives in apps/kpk. The SQLite service lives in services/event-server. Android remains in zonzujiro/mars. Each app installs from its own lockfile.

| Working directory | Local verification               | Release boundary                                                                                                                                        |
| ----------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository root   | `npm run setup`, `npm test`      | KPK requires its own hosting review. Never deploy the repository root.                                                                                  |
| apps/website      | `npm ci`, `npm run check:worker` | `npm run deploy:stage` targets only `mars-web-crm-stage` on its Access-protected workers.dev URL. No production domain or version preview is configured |

All website and CRM deployments must use the gateway in cloudflare.mjs, directly or through the stage, candidate and production entry points. The generated dist/server/index.js expects trusted identity headers from Sites. The Cloudflare gateway strips those headers and authenticates [Access tokens](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) before invoking it. Keep the imported Sites metadata for provenance. Do not push this monorepo to Sites.

## Publish website and CRM from GitHub

Use the manual **Publish website and CRM** action on **main** once the workflow reaches the default branch. Merging a PR into v6 does not deploy anything. KPK and its firmware installer stay on GitHub Pages. This action never publishes the www redirect, changes DNS, attaches a domain, configures Access or transfers CRM records.

| Target     | GitHub environment | WEB_CRM_MODE | Worker and R2 bucket | Behavior                                               |
| ---------- | ------------------ | ------------ | -------------------- | ------------------------------------------------------ |
| stage      | cloudflare-stage   | stage        | mars-web-crm-stage   | Owner-only, writable synthetic data                    |
| candidate  | cloudflare-web     | candidate    | mars-web-crm         | Owner-only, read-only snapshot                         |
| production | cloudflare-web     | production   | mars-web-crm         | Public site and authenticated CRM writes after cutover |

### One-time setup by the repository owner

1. Create both GitHub environments. Restrict deployments to main, require owner approval and disable self-approval where a separate reviewer is available. Use environment secrets only. Keep credentials out of repository-wide secrets, Git, logs and chat.
2. In each environment set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN as secrets. Use separate expiring account-owned tokens in the dedicated MARS account. Grant Workers Editor on mars-web-crm-stage only for stage and mars-web-crm only for web. The Worker configurations and transfer tool target this account. The existing www redirect remains separate. No DNS, route edit or R2 object credentials are needed. Worker editing can affect data through the bindings. Review the workflow, package scripts and Worker code before approving each run.
3. Set the environment variable WEB_CRM_MODE to stage for cloudflare-stage and candidate for cloudflare-web. Keep the four common runtime secrets on the Workers. Production additionally requires PRODUCTION_ACCESS_AUD. The workflow checks their names without exporting their values. Verify the owner Access policies and bucket contents separately.
4. From Actions select Publish website and CRM, main, then stage. Approve the exact commit. For a rehearsal select candidate. The action runs synthetic tests and dry runs without credentials. Wrangler uploads a tagged version with static assets, preserves variables and activates that tag only after a successful upload. Existing Worker triggers and routes remain independent.
5. Leave cloudflare-web in candidate mode until the owner has completed the data and access steps below and authorized cutover. Before enabling writes, disable the workers.dev endpoint and previews, prepare the intended public route separately and confirm no other writer is active. Version uploads alone do not apply those settings. Switch WEB_CRM_MODE to production only for the approved transition. This disables candidate deployments to that same Worker. Never use the read-only candidate as a live website rollback.

For local checks run `npm --prefix apps/website run check:cloudflare` after setup. For a failed deployment inspect the active version in Cloudflare before retrying. If a rollback is necessary, restore the last compatible Worker version for the same mode. This cannot revert database writes. Coordinate data recovery separately.

## Independent www alias

`wrangler.www.jsonc` targets only `www.mars.kyiv.ua/*`. Run `node www.test.mjs`
and `npx wrangler deploy --dry-run --config wrangler.www.jsonc` before deploying
that configuration. Verify the exact route before enabling the proxy on the
www CNAME. Keep the apex and PDA DNS records unchanged. Confirm HTTPS returns
a temporary redirect preserving the path and query. To roll back, restore
DNS only for www before removing its route. The previous alias returned 1034.

## Before any live migration

1. Check the latest saved and deployed Sites revisions against the import. Reconcile subsequent edits. Leave the existing domains, Access settings, publishing and storage in place.
2. Keep separate staging and eventual production buckets. Cloudflare administration and staging are restricted to the owner. Use the exact owner email in the Access allow rule and MARS_EDITOR_EMAIL. Never add the optional production editor to administration, staging or candidate Access policies. Set ACCESS_ISSUER to the HTTPS team origin without trailing slash and ACCESS_AUD to the application audience. Keep the staging entry point stage.mjs, worker-first asset routing and the Access policy covering the entire Worker. Verify the owner can log in and anonymous requests are challenged on every path including assets. The existing Sites organizer permissions remain independent. Before cutover verify private media, editorial permissions, logout, revoked sessions and public pages separately.
3. Keep CRM_READY unset until the destination is verified. The original Worker initializes missing CRM state on first read and can upgrade older state. Use synthetic data for staging. Never point the test suite at live storage.
4. Obtain an approved private export or read-only adapter for the Sites-managed R2 bucket. Neither the Sites source archive nor the public content API includes all records. No direct source bucket binding is currently available. Keep all exports, credentials and raw logs outside Git. Rehearse restore into a fresh isolated bucket.
5. migration/copy.mjs accepts two R2-compatible bucket handles in an offline Node maintenance process. It scans every prefix, checks media referenced by published, draft and withdrawn entries and compares SHA-256, size and metadata. The default mode never replaces existing objects. For a populated target use `copySnapshot(source, destination, {baseline})` only with an immutable, independent snapshot taken at the last common handoff. This is a one-way transfer from a single writer. It permits new keys, changes to traffic records and a newer CRM revision. It rejects deletions, conflicting writes and changes to existing media or backups. Keep both writers stopped for the entire operation, including analytics. Conditional writes protect individual objects. On interruption keep the target offline, retry with the same snapshot and verify the full inventory before reopening. Never bypass conflicts.
6. Before a final copy, implement and rehearse a write fence for editorial changes and a buffered handoff of visit and bot counts. Include backup revisions, v1 and v2 state, authorship, publication history, media, visitor retention, daily shards and cached blocks. Require matching counts and hashes, test public/draft differences and audio ranges, compare stats across Kyiv midnight and exercise rollback with new writes. Do not expose a public bucket or export endpoint.
7. Only after data verification set CRM_READY=yes in the isolated environment. Test the real Access flow, browser editor, uploads, stale revisions, rollback and PDA paths. Check DNS inventory including mail and the existing PDA record. No domain changes until every gate passes. Keep the old service intact. After new writes, reconcile reverse changes before reverting traffic.

## Production CRM access

Keep the primary MARS_EDITOR_EMAIL required. To retain the existing optional editor, configure MARS_SECOND_EDITOR_EMAIL privately on the production Worker and allow that exact address alongside the primary in the production CRM Access policy. Verify the original values with the owner. Do not infer two distinct people from two settings. Leave the optional setting unset when unused.

Protect /organizer and /organizer/* with the production Access application. Use the dedicated PRODUCTION_ACCESS_AUD and team ACCESS_ISSUER. Keep ACCESS_AUD set to the separate candidate audience. Production requires both values and refuses a shared audience. Only the HTTPS apex is served by production.mjs. Set the production audience on the Worker before requesting a production upload. Keep the candidate and stage applications owner-only. Check that its signed cookie reaches the same-origin editor, stats, upload and private media requests. Keep public pages, published media and public content accessible without a login. Verify both editors separately and test logout. For revocation remove the optional Worker setting and Access permission and revoke existing sessions. Staging, candidate, source recovery and administration remain owner-only.

## Production candidate

Run `npm run check:candidate` from this directory. The separate `wrangler.candidate.jsonc` targets the `mars-web-crm` Worker and bucket. Its workers.dev URL requires the owner's production Access policy and a separate JWT audience. Version previews and custom routes stay disabled. The candidate entry point rejects write methods and cannot persist analytics or editor changes. It is only for preflight. Do not direct the public domain at this read-only entry point. The old Sites system remains authoritative until cutover.

## Encrypted source snapshot

The maintenance module `migration/export.mjs` provides `snapshotStream(bucket, recipient, run)` for a trusted source adapter. It is separate from the website and CRM routes. The isolated runtime test uses only synthetic data. Run `node migration/export.test.mjs` from apps/website to rehearse export, restore, verification and interrupted transfers.

1. Use the operator's RSA-OAEP 3072-bit SHA-256 public CryptoKey with wrapKey permission. Pin that recipient in the approved source adapter. Never accept a recipient from a downloader or provide the private key to the Worker. Keep both the encrypted file and private key outside the repository.
2. Drain writers before the final export. For a handoff, pass the exact run identifier and the original bucket containing both layers. Omit the identifier for ordinary snapshots. If the handoff received no traffic, drain all writers and confirm the complete inventory has no buffered objects before using ordinary mode. The stream retains metadata and checks each object against the inventory. The last frame is withheld until a second inventory matches. This detects changes during copying but cannot prevent subsequent writes.
3. Consume the entire stream using a private, authenticated channel. Each object must fit Worker memory during encryption. Confirm the largest media object, request limits and available memory before live use. A partial download is unusable. Reconcile the inventory independently and rehearse the restore into a fresh isolated local bucket before touching the candidate. Use the local rehearsal command below before any remote operation. The remote RECOVERY command below accepts ordinary snapshots only. Never point the synthetic test itself at private storage.
4. No permanent export endpoint is installed. Live source authentication, write suspension, transfer and routing are separate operations. Do not point a production Worker at the synthetic test entry point.

## Offline restore rehearsal

From apps/website with dependencies installed, use a private workstation with enough memory for the decrypted archive and a protected temporary directory. Miniflare may use temporary disk storage. Keep both input files outside Git. No Cloudflare login is needed. Choose exactly one command according to the download type.

```sh
# mars-ordinary.bin
MARS_HANDOFF_RUN='' node migration/rehearse.mjs "$SNAPSHOT" "$KEY_FILE"
# mars-handoff-<run>.bin
MARS_HANDOFF_RUN="$RUN" node migration/rehearse.mjs "$SNAPSHOT" "$KEY_FILE"
```

The command restores into a fresh local R2 emulator, verifies all objects again without writes and disposes of the runtime. A successful JSON report contains the CRM revision, logical object and byte totals and the SHA-256 of the encrypted input. Compare these with independent source evidence and keep the same archive for transfer. A failed run exits nonzero. Stop before any remote restore if verification fails or the source inventory is uncertain. Local success alone cannot establish source completeness, freshness or destination parity.

## Snapshot checks and recovery

From this directory use Node 26.15.1 and Wrangler authenticated to the owner's account. Verify the account and binding names before any transfer. Keep the encrypted exports and private key outside Git. Check the archive's provenance independently. Only use a trusted export from the organizer or authorized transfer job.

```sh
node migration/transfer.mjs verify CANDIDATE "$SNAPSHOT" "$KEY_FILE"
node migration/transfer.mjs verify RECOVERY "$SNAPSHOT" "$KEY_FILE"
```

Before any restore, run the read-only plan with the same arguments you intend to use for restore. For an existing candidate and a saved common baseline, run

```sh
node migration/transfer.mjs plan CANDIDATE "$SNAPSHOT" "$KEY_FILE" "$BASELINE"
```

Omit the baseline for an empty destination. Set MARS_HANDOFF_RUN and MARS_BASELINE_RUN only for the corresponding buffered archives. If the baseline used a different recipient, set MARS_BASELINE_KEY_FILE to its private key path only for commands that take the baseline. Compare archiveSha256 to the offline rehearsal and inspect create, replace and unchanged counts. Planning checks conflicts without writing. It does not reserve the destination or establish that writes will succeed. Keep both writers stopped and repeat verification after restore.

Verification never writes objects. To populate an empty bucket replace `verify` with `restore`. For a fenced incremental transfer into CANDIDATE or RECOVERY, append the path to the last common encrypted export to the restore command. The baseline defaults to the same key. Keep the independent baseline archive immutable. The recovery bucket itself can advance after a reviewed plan. Repeat verification from a new session after copying.

For rollback before writes, keep Sites active. After writes, stop both writers and preserve the newer data. Rehearse `copySnapshot` into isolated storage with the rollback handler and check media, editor state and analytics before considering a rebind. Recovery tests do not confer permission or connectivity to write to the managed Sites bucket.

### Local handoff rehearsal

`migration/fence.mjs` is a rehearsal adapter. Neither live deployment imports it.
Start with a fully upgraded source and an empty handoff namespace. Drain the
original writer before wrapping the source handler in `fence(site, run)`.
This pauses editorial mutations while analytics update private copies of daily
shards. Stop the wrapped handler and drain outstanding requests and bot tasks
before passing `sealedView(bucket, run)` to `copySnapshot`. The view replaces
whole daily shards, so replay does not add the same visits twice. Preserve
the independent baseline and the buffered data until verification succeeds.
Never copy the raw bucket with handoff keys or reopen the original writer
without reconciling buffered traffic. Live export integration and request
draining still require separate verification. The wrapper waits for the
current handler's scheduled bot count before returning its response. This
does not establish that requests in other isolates have completed. The local
rehearsal checks daily totals and session continuity across Kyiv midnight.

For an encrypted snapshot containing buffered shards, set `MARS_HANDOFF_RUN`
to the exact source run for both restore and verify. The export must include
the original objects and buffered objects with their R2 custom metadata.
If the independent common baseline also contains buffered shards, specify its
own `MARS_BASELINE_RUN` when passing that file. Leave both unset for ordinary
snapshots. A snapshot without buffered objects uses the ordinary reader.
Verify the export inventory independently before using either mode.

## Temporary Sites handoff

From the repository root run `npm run prepare:handoff -- <sites-checkout> <public.pem> <unique-run> <UTC-expiry>` with a verified RSA-3072 SPKI public key and ISO timestamp within the next hour. Keep the private key offline. This builds the pinned v53 source and three alternative server entry modules under ignored `.local/`. Neither module ships in a normal release.

Activation requires a separate approved maintenance window. Use only on Sites after verifying that the platform replaces client identity headers, forwards the authenticated owner on both routes and serves the intended server entry instead of cached assets. Never route these modules directly on Cloudflare.

1. With the original client and bucket, `buffer.mjs` blocks CRM changes and buffers traffic under the run ID. Drain older requests and background writes.
2. Switch to `sealed.mjs` and drain all remaining buffered requests including waitUntil tasks before downloading. Normal requests receive 503. The primary editor opens /organizer on https://mars.kyiv.ua and submits the download form. Expiry disables downloads without reopening writes.
3. Verify recovery in isolation. Set `MARS_HANDOFF_RUN` to the exact run for mars-handoff files and leave it unset for mars-ordinary.bin. Reconcile buffered traffic before any rollback to the original writer. No automatic rollback or production transfer occurs.

### Abort before Cloudflare accepts writes

Keep the source sealed and both writers stopped. Save and rehearse the encrypted snapshot first. If Cloudflare has already accepted any changes including traffic, stop here and reconcile those changes separately.

For a buffered run only, use the separately built `rollback.mjs` on trusted Sites with the same run ID. Drain all earlier requests before using the primary editor form at /organizer. The form replaces daily traffic shards conditionally with the complete buffered values, verifies them and clears only the verified overlays. R2 deletion is unconditional, so no buffer writer may be active. More than 32 shards or another run requires manual inspection. A conflict returns 409. Keep maintenance active, investigate the conflict and retry only with the same frozen data. Already copied values are safe to retry. If the window expires, rebuild for the same run.

Before reopening, use the sealed module again to export an ordinary snapshot and compare its logical contents with the saved handoff. A zero result alone cannot prove that the intended run was recovered. Restore the original Sites release only after verification.

### Recover writes accepted by Cloudflare

Stop both writers including scheduled analytics. Keep Sites closed after a switch.
Use a MARS-only local Wrangler profile and set CLOUDFLARE_ACCOUNT_ID to the
reviewed account in migration/remote.jsonc. Keep a separate immutable encrypted
baseline matching the recovery bucket and a verified RSA-3072 public key.
Run from apps/website with absolute output paths outside the repository.

```sh
node migration/cloudflare-backup.mjs "$PUBLIC" "$NEW"
node migration/rehearse.mjs "$NEW" "$KEY_FILE"
node migration/transfer.mjs plan RECOVERY "$NEW" "$KEY_FILE" "$BASE"
node migration/transfer.mjs restore RECOVERY "$NEW" "$KEY_FILE" "$BASE"
node migration/transfer.mjs verify RECOVERY "$NEW" "$KEY_FILE"
```

Stop on any error. Never reuse an output path, including after interruption.
Compare the reported encrypted SHA-256 across steps. Inspect the plan before
restore. Retain the old baseline until verify passes and then keep NEW as the
next common baseline. Set MARS_BASELINE_KEY_FILE if the old key differs and MARS_BASELINE_RUN for buffered baselines only. Scope both variables to plan and restore. Unset both before verify.
For an empty recovery bucket omit BASE. If histories diverge, preserve both
and reconcile offline. Rehearse the last known good application against the
recovered data in isolation before routing. This procedure does not import
into managed Sites, move traffic or authorize reopening an outdated writer.
