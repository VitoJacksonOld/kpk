# Sites v53 comparison before Cloudflare migration

Compared the successful Sites v53 deployment at d1b50c0914d1da98ed53e54cf9d7716385741f7a with KPK v6 at c38b30cf68d512203de3c52a95692e265ac28f17. The older import at Sites v47 (7b63fe3) and v53 both have Git tree b64b706482e942566d33ef12a0a9f09114a46742. Temporary migration changes to worker.mjs were added and removed in three pairs. No Sites source changes from these six revisions need porting. Never bring temporary export handlers into production.

## Reproduce locally

From a clean KPK checkout in Linux or WSL with Node 26.15.1, Git and tar, run

    npm run compare:sites -- /path/to/trusted/sites-git-checkout

Use a trusted local Sites source clone with the pinned commit. This command builds committed HEAD and v53 in temporary directories, runs both copies of test.mjs on both builds and removes temporary outputs. It executes the build and test code from both revisions. It does not read the live bucket, deploy, or require GitHub to access the private source clone. CI exercises the comparison logic with synthetic files. Rerun the full command locally for a new candidate. Verify the latest deployed Sites revision separately before cutover.

## Results

- All 143 Sites paths are accounted for. 110 files in apps/website match byte for byte. The visibility checklist moved to docs/website without edits. Of 32 differing files, 12 match after formatting and seven after JSON parsing. Other differences include runtime refactoring, Cloudflare access and analytics handling, package dependencies and test tooling.
- Both builds produced 94 public paths. All 83 files other than JS, CSS and HTML were byte-identical. Eleven text assets differed. The command reports text changes for review and fails on missing paths, different binary content or changed migration and reading fixtures. It does not establish visual equivalence.
- All four combinations of test suite and build passed. Coverage includes synthetic editing, authorship, publication, stale writes, media, formatting, migration and analytics. These suites exercise the underlying handler. They do not establish that the Cloudflare gateway grants identical access.

## Outstanding differences

Sites has two editor settings. The December 15 change 2a136c2 explicitly tests a second authenticated editor. The settings are secret, so the number of distinct people is unknown. In separate synthetic requests to /organizer, the primary address got 200 on both systems, the second got 200 through Sites and 403 through the Cloudflare gateway, and an unrelated address got 403 on both. That comparison predates the decision to preserve both editor settings. The production gateway now accepts the optional second verified address. Confirm the Worker setting and Access policy before cutover. Staging and the candidate remain owner-only.

KPK adds Cloudflare Access validation, rejects untrusted identity headers and returns 503 without readiness settings or populated organizer state. The read-only candidate cannot accept editorial changes. The production workflow does not move records or change routes. Verify a fresh, consistent transfer with both writers controlled, including drafts, authorship, media, traffic and rollback, before directing the public domain to Cloudflare. Matching Git trees or older recovery reports cannot demonstrate current storage parity.
