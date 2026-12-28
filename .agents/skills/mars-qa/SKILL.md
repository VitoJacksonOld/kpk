---
name: mars-qa
description: Verify MARS gameplay, website, CRM or server changes, browser flows, mobile UX and offline regressions.
---

Read docs/contributor-checks.md. Run npm run impact, inspect consumers beyond the selected paths, then npm run check:affected. Escalate uncertain scope to check:all. Preserve failures and compare with an unchanged checkout before attributing them. Use the same inputs and media for comparisons.

For PDA follow apps/kpk/README.md. Inspect actual overlays, failure states and both modes. Confirm recovery after interruption and reload. For QR commerce test two clients, cancellation, duplicates and balances. For CRM use synthetic records, rejected access and an independent read after saving. Test public visibility separately. Record commands, revision, screenshots, skipped work and media type. A placeholder image cannot establish visual acceptance. Never exercise live accounts or storage.
