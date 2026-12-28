# KPK v6

Read CONTRIBUTING.md and docs/contributor-checks.md. Fetch origin and branch from current origin/v6. Follow .agents/skills/mars-feature, mars-qa and mars-review. Use independent read-only review for material changes. Inspect source, expected behavior, failure states and real consumers. Preserve unrelated work and guardrails. Run Pipeline only on explicit request. Never publish, push, merge or deploy without authorization.

Keep the prior MARS PDA and Android project in zonzujiro/mars. KPK source lives in apps/kpk/src. Rebuild from source. Do not hand-edit bundles. Keep website and organizer access separate. Only use synthetic fixtures. Never commit real saves, private keys, organizer materials, event packs or exports. Check the MARS LARP Space and lore permissions before changing discoverable content.

Use the [M.A.R.S. LARP Space](https://chatgpt.com/space/page_6b05b9afc1048191857fc9185fa79915) for game context (Space ID `page_space_14dc7308f11081919ad970e0d6ffeed9`). Check [Енциклопедія і розкриття лору](https://chatgpt.com/space/page_1fab3ee91a288191bd741df572b28473) before changing what players can discover. Distinguish proposed mechanics and test data from established lore.

Keep unreleased event packs, organizer materials, private player data and unlock keys out of Git. Use synthetic fixtures for development and tests.

## PDA design and review

Before changing or reviewing player-facing UI inspect apps/kpk/README.md, affected gameplay rules, existing implementation, native expected scenarios and docs/contributor-checks.md. Preserve accepted interactions and faction identities. Record changes in design notes and regression tests. Review each flow in context including transient and failure states. Run affected scenarios and inspect actual screenshots with overlays open. Report failures and distinguish browser simulations from physical-device evidence. Viewport size and successful clicks alone do not establish UX acceptance.

## Feature delivery

Use the shared repository workflow below by default. Start Pipeline only when the user explicitly asks to run it for this task. A feature request, issue number or permission to publish an issue alone does not authorize a Pipeline run.

When explicitly requested, run Pipeline from the main KPK checkout. Follow CONTRIBUTING.md. Use the authorized GitHub issue, or draft it and obtain permission before posting. Use the project-local .pipeline/run launcher. Check status, start the issue once and monitor with wait. If blocked, report the blocker and preserve the task. Never approve on the owner's behalf.

Inside a Pipeline assignment follow only the assigned stage in the supplied worktree. Do not start a nested task, switch branches, or deliver manually. Build implements, Check independently reviews, and Pipeline handles delivery only after explicit owner approval. Use the supplied check commands so Pipeline records evidence. Keep deployment separate.

## Shared repository workflow

For setup use CONTRIBUTING.md. For implementation, QA and independent review follow the matching shared skill under .agents/skills/mars-feature, mars-qa or mars-review (SKILL.md), even when the contributor only describes the outcome. See docs/contributor-checks.md for application boundaries. Use a fresh branch from fast-forwarded origin/v6 for independent changes. Keep corrections on the existing branch. Preserve unrelated work.

Use an independent read-only reviewer for material changes. Give them the original request, sources and exact candidate. Correct findings and recheck affected behavior. Disclose unavailable checks. Do not weaken tests, bypass hooks, publish data, merge or deploy to complete a feature request.
