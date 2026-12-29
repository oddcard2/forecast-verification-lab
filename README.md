# Forecast Verification Lab

A standalone, client-side web application for comparing binary precipitation forecasts at one station over 30 days.

## Open the app

https://oddcard2.github.io/forecast-verification-lab/

## Features

- Generate and edit pairs of forecasts with prescribed event and true-positive counts.
- Compare accuracy, F1, F1.5, ETS, HSS, PSS and climatology-based Gerrity Skill Score, plus optional metrics.
- Record blinded, timestamped human preferences and revisit randomly ordered forecast pairs.
- Analyze agreement between metrics and human judgments.
- Keep collections in browser local storage and import/export JSON backups.

## Deployment

Enable GitHub Pages in Settings → Pages, choose Deploy from a branch, and select `main` and `/ (root)`. The static `index.html` requires no build step or server-side dependencies.

## Local use

Run `python -m http.server 8000` from the repository root and open http://localhost:8000/.

## Data

Forecast collections and decisions are stored locally in the browser, not in the repository. Export JSON backups before clearing browser storage or switching devices or origins.

## Documentation

- [Initial specification](docs/SPECIFICATION.md) — approved baseline requirements and acceptance criteria.
- [Technical design and data contract](docs/TECHNICAL_DESIGN.md) — formulas, ranking, JSON schema, blind evaluation and analytics.
- [Verification checklist](docs/TESTING.md) — reference numerical fixtures, browser and deployment checks.
- [Agent instructions](AGENTS.md) — conventions for future coding agents and maintainers.

The current app is a descriptive research demo; it is not a statistical test of universal metric superiority. See the technical design for limitations.

## Regression tests

Run `node --test tests/core.test.cjs` for the dependency-free mathematical and data-contract tests. Install the test-only Playwright dependency and Chromium to run browser tests (see [Testing](docs/TESTING.md)). GitHub Actions runs both suites for pull requests and pushes to main.
