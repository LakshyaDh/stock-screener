"""
Pulls stock data from Yahoo Finance and saves it to data/stocks.json.

GitHub Actions runs this every night (see .github/workflows/update-data.yml),
so the website always reads fresh data without needing an API key.

Run it yourself with:
    pip install yfinance
    python scripts/fetch_data.py
"""

import json
import os
import sys
from datetime import datetime, timezone

import yfinance as yf

from tickers import TICKERS

OUT_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "stocks.json")


def num(value):
    """Return a clean float, or None if Yahoo gave us nothing useful."""
    try:
        value = float(value)
    except (TypeError, ValueError):
        return None
    if value != value:  # NaN check (NaN is the only value not equal to itself)
        return None
    return value


def fetch_one(symbol):
    t = yf.Ticker(symbol)
    info = t.info

    price = num(info.get("currentPrice")) or num(info.get("regularMarketPrice"))
    if price is None:
        raise ValueError("no price")

    # Weekly closing prices for the last year, used for the chart
    hist = t.history(period="1y", interval="1wk")
    history = [
        [idx.strftime("%Y-%m-%d"), round(float(close), 2)]
        for idx, close in hist["Close"].dropna().items()
    ]

    # 1-year return from the first and last weekly close
    change_1y = None
    if len(history) >= 2 and history[0][1] > 0:
        change_1y = history[-1][1] / history[0][1] - 1

    # Dividend yield: calculated ourselves from the annual dividend,
    # because Yahoo has changed the format of its own yield field before.
    annual_div = num(info.get("trailingAnnualDividendRate")) or 0.0
    div_yield = annual_div / price if price else None

    return {
        "ticker": symbol,
        "name": info.get("shortName") or info.get("longName") or symbol,
        "sector": info.get("sector") or "Other",
        "country": "Canada" if symbol.endswith(".TO") else "US",
        "currency": info.get("currency") or "USD",
        "price": round(price, 2),
        "marketCap": num(info.get("marketCap")),
        "pe": num(info.get("trailingPE")),
        "forwardPe": num(info.get("forwardPE")),
        "pb": num(info.get("priceToBook")),
        "dividendYield": div_yield,
        "revenueGrowth": num(info.get("revenueGrowth")),
        "profitMargin": num(info.get("profitMargins")),
        "beta": num(info.get("beta")),
        "high52": num(info.get("fiftyTwoWeekHigh")),
        "low52": num(info.get("fiftyTwoWeekLow")),
        "change1y": change_1y,
        "freeCashFlow": num(info.get("freeCashflow")),
        "sharesOutstanding": num(info.get("sharesOutstanding")),
        "history": history,
    }


def main():
    stocks, failed = [], []
    for symbol in TICKERS:
        try:
            stocks.append(fetch_one(symbol))
            print(f"ok   {symbol}")
        except Exception as e:  # one bad ticker shouldn't kill the whole run
            failed.append(symbol)
            print(f"FAIL {symbol}: {e}")

    # Safety check: if most tickers failed (Yahoo down, blocked, etc.),
    # keep yesterday's file instead of overwriting it with junk.
    if len(stocks) < len(TICKERS) / 2:
        print(f"Only {len(stocks)}/{len(TICKERS)} succeeded, keeping old data.")
        sys.exit(1)

    out = {
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "sample": False,
        "stocks": stocks,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"Saved {len(stocks)} stocks ({len(failed)} failed).")


if __name__ == "__main__":
    main()
