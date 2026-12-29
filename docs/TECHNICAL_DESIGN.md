# Technical design and data contract

## Implementation map

Root `index.html` contains styles, HTML shell, `script#core` (calculation, validation, merge) and `script#ui` (state, rendering, event handlers and persistence). No build artifacts or package dependencies. `.nojekyll` disables Jekyll processing. The normal publishing source is `main` at repository root.

Core constants: N=30, VERSION=1, KEY=`forecast-verification-lab-v1`. Core functions: `range`, `makePair`, `matrix`, `metrics`, `preference`, `strength`, `analysis`, `validate`, `mergePairs`. UI handles compare phases settings → edit → vote → done, selection/reveal, analytics, collection and import/export. Scores are derived, not stored.

## Count and generation contract

Let O=sum(fact), P=sum(forecast), T=TP, N=30. FP=P−T, FN=O−T, TN=N−O−P+T. Feasible T satisfies max(0,O+P−N) ≤ T ≤ min(O,P).

`makePair` shuffles a vector with exactly O rain days; independently for each forecast it samples T distinct wet positions and P−T distinct dry positions by shuffling their index lists. Both forecasts use the same observations. This is random conditional on counts, not a meteorological event generator; no autocorrelation or storm structure is modeled. Regenerate keeps current counts, climate and draft ID/metadata. Manual toggles update counts. Count percentages are rounded to nearest whole day when entered; TP precision is T/P. For P=0 the precision input is disabled. The UI climate range is 0.01–99.99 percent (0.0001–0.9999 as fractions); import validation accepts any finite p strictly between 0 and 1.

## Metric contract

Let R=OP/N, D=TP·TN−FP·FN, and p be external climatological rain probability.

| Key | Score | Formula | Preference |
| --- | --- | --- | --- |
| accuracy | Accuracy | (TP+TN)/N | Higher |
| f1 | F1 | 2TP/(2TP+FP+FN) | Higher |
| f15 | F1.5 | 3.25TP/(3.25TP+FP+2.25FN) | Higher |
| ets | Equitable Threat Score (Gilbert Skill Score) | (TP−R)/(TP+FP+FN−R) | Higher |
| hss | Heidke Skill Score | 2D/[O(N−P)+P(N−O)] | Higher |
| pss | Peirce Skill Score (TSS) | TP/O−FP/(N−O) | Higher |
| gss | External-climatology binary Gerrity | [TP(1−p)/p+TN p/(1−p)−FP−FN]/N | Higher |
| csi | Critical Success Index | TP/(TP+FP+FN) | Higher |
| mcc | Matthews correlation coefficient | D/√[PO(N−O)(N−P)] | Higher |
| precision | Precision | TP/P | Higher |
| recall | Probability of Detection | TP/O | Higher |
| bias | Frequency Bias | P/O | Closest to 1 |
| far | False Alarm Ratio | FP/P | Lower |

Ratios with zero denominator return null (N/A). PSS is undefined if all observations are wet or all dry. Do not conflate FAR (FP/P) with false positive rate FP/(N−O). GSS uses a reward for a correct wet event of (1−p)/p, correct dry p/(1−p), and −1 for either error. It is a modified score: p is not the sample event frequency unless the user chooses it so. It can exceed 1 for samples whose prevalence differs from climate. For 0<O<N and p=O/N, GSS=PSS. ETS and HSS satisfy HSS=2ETS/(1+ETS) where defined and hence have the same unrounded preference. F1 and CSI likewise have monotonic relation F1=2CSI/(1+CSI) where defined. Do not interpret related metrics as independent evidence.

### Rounding and ranking

The code defines integer hundredths as Math.round((x+Number.EPSILON)*100), displayed with two decimals; this is the current JS rounding convention (including negative ties toward +∞). For the table, calculate preference on these integer values. FAR reverses ordering; bias uses negative distance from 100 in integer hundredths. Equal preferred distance for bias is a tie even if the displayed bias values differ. Grey indicates tie or undefined comparison. Shade index is the absolute rounded score difference in hundredths (bias: difference of distances), capped at 10; equal or unavailable uses index 0. Unrounded analytics compares transformed raw values with absolute tie tolerance 1e−12. Neither display rounding nor swapped order changes stored records.

## Schema version 1

An exported JSON object has `schemaVersion: 1`, `exportedAt` (UTC ISO timestamp), and `pairs` (array). The localStorage envelope uses `schemaVersion`, `pairs` and optional metric preference list `enabled` (metric keys; core seven always enabled). The export does not transfer enabled settings.

Each pair:

| Field | Type / meaning |
| --- | --- |
| id | Nonempty string, ≤200 characters, unique in collection |
| createdAt | Timestamp string (generated as UTC ISO 8601; import requires parseable date) |
| name | Optional descriptive string, normalized to empty if absent |
| notes | Optional notes/tags string, normalized to empty if absent |
| climate | Finite fraction strictly between 0 and 1 |
| fact | Array of exactly 30 numeric 0/1 values |
| forecasts | Array of exactly two 30-element numeric 0/1 vectors in canonical order |
| decisions | Array of decision objects, sorted ascending by timestamp |

Each decision:

| Field | Type / meaning |
| --- | --- |
| id | Nonempty string, ≤200 characters, unique within pair |
| date | Parseable timestamp string; generated as UTC ISO 8601 |
| preference | first, second, or equal in canonical forecast order |
| confidence | Empty string, low, medium, or high |
| comment | String, optional, defaults to empty |
| initial | Boolean marker for the initial decision |

A nonempty decision list must have exactly one initial marker; empty arrays are accepted on import. The initial marker is preserved, not recomputed from ordering. Currently the validator coerces initial to boolean and does not require it to be earliest by timestamp; generated data marks the first vote. Imported dates are checked for parseability rather than strict ISO formatting. IDs are generated with crypto.randomUUID when available, with fallback.

### Save, import and merge

Generation creates an in-memory draft; initial vote saves it. Reload restores saved pairs and enabled metrics. Unreadable existing storage is not overwritten; storage failures are surfaced and JSON export remains available. Browser storage is per origin and browser profile, not per device account; the application-specific key avoids ordinary collisions with other project sites on the same GitHub Pages origin. Do not rely on path separation as a security boundary.

Imports validate all incoming pairs before applying changes. A new pair ID adds a record. A matching pair ID requires exact matching climate, fact and ordered forecasts; otherwise skip and count a conflict. Matching decision IDs with identical normalized content are deduplicated; differing content or a second initial marker is skipped as a conflict. Add nonconflicting new decisions and sort by date. Existing name, notes and createdAt are retained for matching pair IDs. Import does not clear existing records. Export before deletion, clearing storage or switching origins. No server-side data is transmitted.

## Blind review and analytics

Canonical pair order remains stable. A fair random swap determines presentation order for each voting session. Swap first↔second in submitted votes when needed and map stored history to presentation order; equal stays equal. Select-mode sampling excludes the previous pair if alternatives exist, finds the minimum decision count in the remaining pool and samples uniformly among pairs at that minimum. Skip records nothing. Collection inspection can reveal previous scores on rated pairs; blinding is confined to the voting screen.

For metric m and pair i with both scores defined and n_i>0 human votes, let h_i be the number of votes agreeing with the metric's three-way preference. Per-pair agreement = mean_i(h_i/n_i). Per-decision agreement = sum_i(h_i)/sum_i(n_i). Plurality agreement uses only pairs with a unique most frequent human preference (not necessarily a majority); compare once per such pair. Equal is a normal category. Confidence is recorded but not used as a weight. A pair is omitted for a metric if either value is undefined. Empty denominators are N/A.

Pairwise metric agreement uses all selected pairs (including unrated), excluding pairs undefined for either metric, one weight per pair. Repeat consistency on a pair with n≥2 is sum_c n_c(n_c−1)/[n(n−1)], averaged equally across eligible pairs. Climate filters: dry p<0.2; moderate 0.2≤p<0.5; wet p≥0.5. Strong disagreement ranks pairs by 1−max_c(metric count_c)/defined metric count; display up to ten positive disagreements. Related metrics can make this ranking redundant.

## Limits and extension points

Synthetic sequences do not represent realistic weather dynamics, and one person's repeated votes are not independent samples. No confidence intervals, station weighting, or population inference are implemented. Local storage quotas and browser behavior vary; multi-tab concurrent writes are not coordinated. There is no seeded reproducibility beyond exporting the actual vectors. The checked-in automated regression suite exercises the shipped core script and representative Chromium workflows; consult docs/TESTING.md for scope and limitations. Changes to these limitations should be separately scoped; do not change the baseline silently.
