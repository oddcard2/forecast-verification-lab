# Agent instructions

## Purpose and source of truth

Forecast Verification Lab is a research/demo tool for investigating how binary precipitation verification metrics rank two forecasts for the same station and 30-day period, and how those rankings agree with human judgments.

Read [the initial specification](docs/SPECIFICATION.md), [technical design and data contract](docs/TECHNICAL_DESIGN.md) and [verification checklist](docs/TESTING.md) before changing behavior. The initial specification records the approved baseline; implementation details belong in the technical design. If code and requirements differ, report the discrepancy rather than silently redefining the experiment. Update the appropriate documentation when an explicitly approved change alters behavior.

## Architecture and scope

- The deployed entry point is root `index.html`, with embedded CSS, a pure calculation/data script (`id="core"`) and a browser UI script (`id="ui"`).
- Keep the site compatible with GitHub Pages project URLs and ordinary static HTTP serving. No backend, build step, account system, telemetry, external network requests or runtime dependencies unless explicitly approved.
- Keep calculations independent of DOM and storage so they can be tested independently. Prefer narrowly scoped, readable changes; a modular refactor is acceptable only if it preserves the static deployment and data compatibility.
- Do not add speculative features or change mathematical definitions, edge-case policy, scoring direction, preference rules, default metrics, or sampling methodology without documenting and obtaining approval for the semantic change.

## Scientific invariants

- One common 30-element binary observation vector; two 30-element binary forecast vectors. Rain = 1, dry = 0. All confusion counts are nonnegative integers and sum to 30.
- The feasible TP range is max(0, O + P − N) through min(O, P). Generation and regeneration must satisfy it exactly; manual edits must derive counts from vectors.
- Climate probability is external to the 30-day observations, not estimated from them. GSS means the modified external-climatology binary Gerrity score, NOT Gilbert Skill Score (ETS) or the standard sample-frequency Gerrity score.
- Undefined ratios remain null in calculations, N/A in the UI, and are excluded from comparisons; do not substitute zero or perfect skill. The seven original metrics are always available.
- Compare display scores after rounding to 0.01; analytics supports both rounded and unrounded ranking. FAR is minimized; frequency bias is ranked by distance to 1; all other metrics are maximized. Equality is its own decision category.
- In blind voting, hide metric values, confusion matrices and past judgments until the vote is recorded. Generation counts are necessarily visible while constructing a pair. Randomize presentation order at voting time and map votes back to canonical order.
- Once rated, sequences and climate are immutable. Duplicate into an unrated draft with a new ID to edit. Preserve original and subsequent votes with stable IDs and timestamps. Never rewrite history based on display order.

## Persistence and security

- Treat localStorage and imported JSON as untrusted. Validate structure, binary values, IDs, timestamps, climate and votes. Escape user-controlled content before inserting HTML; prefer textContent or safe DOM APIs for new UI.
- Preserve schema version 1 and existing localStorage key unless a tested migration is required. Do not overwrite unreadable storage; warn and support export.
- Imports must not silently replace immutable pair content or conflicting decision IDs. Deduplicate identical records and preserve existing data. Deletion needs confirmation. Never upload user data or secrets to the repository.
- Changes to the JSON contract require documentation, compatibility tests and an explicit migration strategy.

## Working and verification

1. Read relevant code and docs, inspect branch status and keep unrelated changes intact.
2. Implement the smallest coherent change and add/adjust tests or the checklist for affected behavior.
3. Run the automated core suite with `node --test tests/core.test.cjs` and relevant Chromium regression tests following docs/TESTING.md, plus any uncovered acceptance checks. Clearly distinguish checks actually run from those not run.
4. Report changed files, behavior, tests, limitations and any semantic decisions. Prefer a focused PR for nontrivial changes; direct main commits only when requested or consistent with the owner's explicit workflow. Never force-push or change hosting configuration without authorization.

Serve locally with `python -m http.server 8000` from the repository root. Open `http://localhost:8000/`. Production target: https://oddcard2.github.io/forecast-verification-lab/.
