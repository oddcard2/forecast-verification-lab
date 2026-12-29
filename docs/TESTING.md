# Verification checklist

This is a reproducible acceptance checklist, not an automated test report. The checked-in regression suite covers the core calculations and representative browser workflows; remaining checklist items require additional or manual verification. Record actual results and environment in each change/PR; do not claim unchecked items passed.

## Run locally

From repository root:

```sh
python -m http.server 8000
```

Open http://localhost:8000/ in a modern browser. Use a separate test profile/origin or back up your collection before destructive tests. Check the browser console for errors. Test at least desktop and narrow mobile widths; test the GitHub Pages project path separately when deployed.

## Mathematical checks

Use the pure core script (script#core in index.html) independently of DOM and storage, or evaluate it in a browser test harness. For all nonnegative integer quadruples TP, FP, FN, TN summing to 30 (5,456 possibilities), verify invariants, zero-denominator policy, score directions and finite values for ordinary valid climate probabilities. For every O,P in 0..30 and feasible TP, generate vectors and verify exact counts and TP; test both forecasts against the same fact vector. Check regeneration preserves each confusion matrix and climate while permitting new placement. Do not assert a random redraw must differ, especially for degenerate counts.

Reference fixture: O=10, P1=12, TP1=8, P2=7, TP2=6, p=0.30. Matrices in (TP,FP,FN,TN) order are (8,4,2,16) and (6,1,4,19). Difference (2,3,−2,−3). Values below rounded to 0.01:

| Metric | Forecast 1 | Forecast 2 |
| --- | ---: | ---: |
| Accuracy | 0.80 | 0.83 |
| F1 | 0.73 | 0.71 |
| F1.5 | 0.75 | 0.66 |
| ETS | 0.40 | 0.42 |
| HSS | 0.57 | 0.59 |
| PSS | 0.60 | 0.55 |
| GSS (clim.) | 0.65 | 0.57 |
| CSI | 0.57 | 0.55 |
| MCC | 0.58 | 0.61 |
| Precision | 0.67 | 0.86 |
| Recall | 0.80 | 0.60 |
| Frequency Bias | 1.20 | 0.70 |
| FAR | 0.33 | 0.14 |

Check expected values directly from formulas rather than trusting a displayed rounded value; negative skill must not be clipped. Verify HSS=2ETS/(1+ETS) and F1=2CSI/(1+CSI) whenever defined, and GSS=PSS at p=O/N for mixed observations. Check GSS can exceed 1 (all rain, perfect prediction, p=0.1 yields 9).

Edge cases:
- All dry, both always dry: accuracy 1; F1/F1.5, ETS, HSS, PSS, CSI, MCC, precision, recall, bias, FAR undefined; climate GSS=p/(1−p).
- All wet, both always wet: accuracy/F1/F1.5/CSI/precision/recall/bias 1; ETS/HSS/PSS/MCC undefined; FAR 0; GSS=(1−p)/p.
- Mixed observations, perfect forecast: all skill metrics 1 except climate GSS (may differ from 1), bias 1, FAR 0.
- No forecast rain with mixed observations: precision/FAR/MCC undefined; recall 0; bias 0.
- Same confusion counts with differing temporal placement: all scores equal.
- Bias 0.8 vs 1.2 ties by distance, FAR lower is better, raw scores tied only within tolerance. A pair with either metric undefined is not treated as equal.
- Rounding test: 0.501 vs 0.504 ties on display; 0.50 vs 0.51 uses shade 1; ≥0.10 caps at shade 10. Include negative values and verify exact UI rounding semantics.

## End-to-end workflow

- Change counts and percentages in both directions; enter invalid/fractional/out-of-range counts; change O/P to force TP adjustment; verify limits and messages. Test P=0, disabled precision, and climate endpoints.
- Generate a pair, toggle one cell in each row, verify symbols/color and derived counts; regenerate and verify counts persist; verify scrolling and keyboard focus on cell edit.
- Start blind comparison: metrics, matrices and prior votes are absent. Record preference and optional confidence/comment. Check pair saved once, correct canonical mapping for both swapped and unswapped presentation, initial marker, timestamp, and results.
- Check sequence colors (blue/white observation, green/red forecast); metric winner/loser shades and grey ties; matrix axis order, signed difference and sorted history.
- Enable an optional metric and verify original seven remain; reload to check preferences and pairs persist.
- Select mode: empty-state handling, skip without vote, next pair, selection among least-rated eligible pairs, avoid immediate repeat if possible, random order, append vote, reveal history. Check both first/second and equal in either order.
- Collection: search notes/name, sort, inspect, vote again, duplicate into new draft with no votes, cancel/confirm deletion. Existing sequences and votes must not change during duplication.
- Export collection and import into clean test profile; verify data and timestamps match, repeated import is idempotent, merge of additional votes, skip conflicts (immutable pair, decision ID, second initial), reject malformed JSON and unsupported schema. Verify invalid imports leave original collection intact.
- Reload after save and after import; check actual localStorage persistence. Simulate unavailable storage and invalid saved data; show a warning, avoid overwriting unreadable data and allow export.
- Check user-supplied name, notes and comments with HTML/script-like text render literally; do not run scripts. Ensure no external network calls from app and no private data committed.

## Analytics fixtures

For a chosen metric whose preferences are defined on two pairs, create P1 with 1 agreeing vote out of 1, P2 with 1 agreeing out of 3. Expect per-pair (1+1/3)/2=66.7%, per-decision 2/4=50%; verify eligible counts. Check an explicit equal preference and tied human pluralities separately. Add an undefined pair and confirm it is excluded from that metric only. Verify repeat consistency: votes first, first, second → 2/6=33.3%; unanimous votes → 100%. Compare rounded versus unrounded mode and climate filters at 20% and 50% boundaries. Check inter-metric agreement on defined pairs, case inspection and empty data.

## Deployment checks

- Repository root contains index.html and .nojekyll. GitHub Pages source should be main / (root).
- Verify the actual live URL responds and displays all modes; verify console and persistence on that origin. A successful commit alone is not evidence of live deployment.
- After a new version, reload the site with an existing v1 collection and confirm compatibility; export/import backup before destructive or migration tests.

## Automated regression suite

Run from the repository root with Node.js 22 and Python 3.12 (other compatible versions may work):

```sh
node --test tests/core.test.cjs
python -m pip install -r requirements-test.txt
python -m playwright install chromium
python -m unittest discover -s tests -p 'test_*.py' -v
```

On Linux, use `python -m playwright install --with-deps chromium` if system browser dependencies are missing. Optionally set `CHROMIUM_EXECUTABLE` to the path of a locally installed compatible Chromium. Browser tests launch an ephemeral local HTTP server and isolated browser contexts, so they do not touch your personal collection or require the production site. Node tests extract the actual shipped core script from index.html; they require no npm packages. Playwright is test-only, pinned in requirements-test.txt.

The core suite covers all 5,456 confusion matrices at six climate probabilities, all feasible generation configurations, reference scores, metric identities and ranking, validation, merge conflicts and agreement aggregation. Browser coverage includes count synchronization, regeneration, blind voting and mapping, sampling priority, a mobile-width sequence check, optional metrics, reload persistence, JSON export/import, duplicate/delete and unreadable storage. The tests intentionally do not measure the statistical uniformity of random generation or perform full cross-browser/visual regression.

GitHub Actions runs separate core and browser jobs on pull requests, pushes to main and manual dispatch. Check both jobs before merging changes. Production GitHub Pages deployment and Safari/mobile-device behavior are still separate verification tasks.
