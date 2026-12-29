# Initial product specification

Baseline: v1, approved requirements from the initial design discussion, 2026-12-29. This document captures the intended behavior, not a claim that every possible edge case has been tested. Future changes should be recorded explicitly rather than retroactively changing the baseline.

## Objective and scope

Investigate which binary forecast verification scores correspond to subjective preferences, how scores differ in magnitude, and how results depend on precipitation climatology and repeated human judgments. Each experiment represents one station and 30 ordered days, with one observed binary sequence and two forecast binary sequences. No real forecast retrieval, probabilistic forecasts, intensity thresholds, spatial aggregation, user accounts, or shared server storage are required.

## Functional requirements

### F1 — Compare 2 forecasts

- Enter external climatological precipitation probability; independent of observed rain frequency.
- Enter observed rainy days O, forecast rainy days P1/P2, and true positives TP1/TP2. Day counts are integers 0–30. Rain day counts and percentages synchronize both ways; TP and precision synchronize both ways. Percentages correspond to feasible whole-day counts; precision is undefined if P=0.
- Constrain TP to its mathematically feasible range. Generate random binary sequences satisfying the specified counts, using the same facts for both forecasts.
- Allow manual editing of each day and regeneration with identical confusion counts but new random temporal placement. Include optional name and notes/tags.
- Before the initial judgment, show the sequences and climatology but hide scores, matrices and history. Randomize forecast presentation order for the judgment. Accept forecast 1, forecast 2 or equal, plus optional confidence and free-text comment. Save the pair with its initial timestamped decision; then reveal results.
- The generation controls necessarily expose aggregate counts before the blind stage; this is score-blind evaluation, not full experimental blinding.

### F2 — Select better forecast

- Draw from saved pairs, favoring those with fewer decisions. Randomize the displayed order of the two forecasts. Provide a skip option that records no vote.
- Present facts, forecasts and climatology before judgment. Hide scores, matrices and previous decisions until submission.
- Append a timestamped decision to the selected pair, mapping the displayed choice to the original forecast identity. Do not replace the initial vote or prior decisions.
- After voting, reveal the metrics, matrices and full history; allow moving to the next pair.

### F3 — Analyze results

- Compare each metric's three-way preference with human preferences, with both equal-weight-per-pair and equal-weight-per-decision aggregation.
- Show sample sizes and exclude undefined comparisons rather than treating them as ties or misses.
- Support rounded and unrounded metric ranking, climatology filtering, pairwise metric agreement, human repeat-vote consistency and inspection of strong metric disagreement cases.
- Also show agreement against the unique human plurality when one exists; do not confuse a tied plurality with an explicit human equal vote.
- This is descriptive analysis, not inferential evidence that one metric is universally superior.

### F4 — Collection

- Persist complete sequences, climate and timestamped decisions in the local browser. Allow inspection, search/sort, deletion of any pair, and JSON import/export.
- Retain the original decision and all later decisions sorted chronologically. Keep pair identity and original forecast order stable.
- Duplicate existing pairs into editable drafts without transferring decisions, rather than mutating rated inputs.
- Validate imports and merge nonconflicting data without silently overwriting existing records. Include a version in the JSON format.

## Visualization requirements

- Show the sequence table with three data rows (Fact, Forecast 1, Forecast 2) and 30 day columns. Facts: blue for rain, white for dry. Forecasts: green for correct, red for incorrect. Symbols distinguish rain from dry independently of color. Day labels and horizontal scrolling should keep it usable on small screens.
- Results order: metric comparison, confusion matrices, decision history (the sequences remain above them).
- Metrics table: metric name and the two values, rounded to hundredths. Both cells grey for equal rounded preference or unavailable comparison; otherwise green for winner and red for loser. Ten increasing color intensities for differences from 0.01 to 0.10; cap intensity beyond 0.10. Respect metric direction; bias uses difference in distances to optimum.
- Two 2×2 matrices plus signed element-wise difference, shown consistently in presentation order (displayed forecast 1 minus displayed forecast 2). Label observed versus predicted axes, and TP, FP, FN, TN.
- Decision history: chronological local-time display, original decision identified, preferences mapped to displayed order; include optional confidence and comment.

## Metric requirements

Mandatory: Accuracy, F1, F1.5, ETS, HSS, PSS (Peirce Skill Score), GSS (binary Gerrity with external climate). Optional: CSI, MCC, Precision, Recall/POD, Frequency Bias, FAR. The first seven are enabled by default and remain visible.

Zero denominators are N/A; exclude comparisons if either score is undefined. Maximize all metrics except FAR (minimize) and frequency bias (closest to 1). Exact mathematical definitions, rounding conventions and aggregation are in [Technical design](TECHNICAL_DESIGN.md).

## Deployment and privacy

Static GitHub Pages application, no backend or external dependencies. Data is browser-local; JSON export/import supports backup and device/origin transfer. A publicly hosted app does not make its local data a shared collection. Preserve mobile and desktop usability. No automatic synchronization is expected.

## Acceptance

The workflows above and the mathematical, data integrity and browser checks in [Testing](TESTING.md) form the baseline acceptance criteria.
