# Stock Screener

A web app for screening US and TSX stocks by valuation, dividends, growth and momentum, with an interactive DCF model for each stock.

**Live demo:** `https://<your-username>.github.io/stock-screener/`

<!-- Add a screenshot here once it's live: ![screenshot](screenshot.png) -->

## Features

- **Screener table** covering 48 US and Canadian stocks, with filters for country, sector, P/E, dividend yield, revenue growth and market cap. Click any column to sort.
- **Preset screens** (Value, Dividend, Growth, Momentum, Aerospace), each with its rule written out in plain English.
- **Stock detail view** with a 1-year price chart (hand-drawn SVG, no chart library) and key stats.
- **Interactive DCF**: sliders for growth, discount rate and terminal growth update the fair value per share live and show how much of the value depends on the terminal value.
- **Automated data pipeline**: a GitHub Action pulls fresh data every weekday evening, so the site stays current without a server or API key.

## How it works

```
GitHub Actions (nightly)
   └─ scripts/fetch_data.py ── Yahoo Finance (yfinance)
         └─ writes data/stocks.json ── committed to the repo
                └─ GitHub Pages serves the site
                      └─ js/app.js loads the JSON and does all filtering in the browser
```

A static site can't keep an API key secret, and calling a data API from every visitor's browser would hit rate limits. Fetching once a night on GitHub's servers and saving the result as a file avoids both problems.

## DCF model

Two-stage free cash flow model (`js/dcf.js`):

1. Grow the latest free cash flow at rate *g* for 5 years and discount each year at rate *r*.
2. After year 5, value the remaining cash flows as a growing perpetuity: TV = FCF₅ × (1 + g_T) / (r − g_T).
3. Fair value per share = (PV of 5-year FCF + PV of terminal value) / shares outstanding.

The model refuses to run when free cash flow is negative or when *r* ≤ *g_T*, and it skips banks and insurers, where DCF on free cash flow isn't meaningful. It's a simplified model for comparing assumptions, not a full analyst valuation.

`tests/dcf.test.js` checks the model against hand-calculated cases (`node tests/dcf.test.js`).

## Run it locally

```bash
# Browsers block loading data files from file://, so use a tiny local server:
python -m http.server 8000
# then open http://localhost:8000
```

To pull real data yourself:

```bash
pip install -r requirements.txt
python scripts/fetch_data.py
```

## Project structure

```
index.html              page layout
css/style.css           styling
js/app.js               loading, filters, sorting, table, detail panel
js/dcf.js               DCF model
js/chart.js             SVG price chart
scripts/tickers.py      list of stocks covered
scripts/fetch_data.py   pulls data from Yahoo Finance
scripts/make_sample_data.py   placeholder data for development
tests/dcf.test.js       DCF unit tests
.github/workflows/update-data.yml   nightly data update
```

## Possible next steps

- Watchlist saved in the browser
- Side-by-side comparison of two stocks
- Expand the universe to the full S&P 500 and TSX 60

---

Data from Yahoo Finance via the unofficial `yfinance` library. For learning and demonstration only, not investment advice.
