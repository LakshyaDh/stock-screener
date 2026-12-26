"""
Makes FAKE placeholder data so the site works before the first real fetch.
The numbers are random values in typical ranges for each sector, not real figures.
The site shows a "sample data" banner whenever this file is in use.

    python scripts/make_sample_data.py
"""

import json
import math
import os
import random
from datetime import date, timedelta

from tickers import TICKERS

random.seed(42)  # same "random" numbers every run

SECTORS = {
    "Technology": ["AAPL", "MSFT", "NVDA", "AMD", "INTC", "SHOP.TO", "CSU.TO"],
    "Communication Services": ["GOOGL", "META", "NFLX", "DIS", "BCE.TO", "T.TO"],
    "Consumer Cyclical": ["AMZN", "HD"],
    "Industrials": ["BA", "LMT", "RTX", "GE", "CAT", "CNR.TO", "CP.TO", "WSP.TO", "CAE.TO", "BBD-B.TO"],
    "Financial Services": ["JPM", "V", "BRK-B", "RY.TO", "TD.TO", "BNS.TO", "BMO.TO"],
    "Healthcare": ["JNJ", "PFE", "MRK", "UNH"],
    "Consumer Defensive": ["PG", "KO", "PEP", "COST", "WMT", "ATD.TO"],
    "Energy": ["XOM", "CVX", "ENB.TO", "CNQ.TO", "SU.TO"],
    "Basic Materials": ["NTR.TO"],
}
SECTOR_OF = {t: s for s, ts in SECTORS.items() for t in ts}

# (P/E range, dividend yield range, revenue growth range, margin range)
PROFILE = {
    "Technology": ((25, 60), (0, 0.01), (0.05, 0.40), (0.15, 0.45)),
    "Communication Services": ((15, 35), (0, 0.06), (0.0, 0.20), (0.10, 0.35)),
    "Consumer Cyclical": ((20, 45), (0, 0.025), (0.03, 0.15), (0.05, 0.12)),
    "Industrials": ((15, 35), (0, 0.03), (0.0, 0.15), (0.05, 0.18)),
    "Financial Services": ((10, 18), (0.01, 0.055), (0.0, 0.10), (0.20, 0.45)),
    "Healthcare": ((12, 30), (0.01, 0.04), (-0.05, 0.10), (0.08, 0.25)),
    "Consumer Defensive": ((18, 40), (0.005, 0.035), (0.0, 0.08), (0.03, 0.22)),
    "Energy": ((8, 18), (0.03, 0.07), (-0.10, 0.08), (0.08, 0.20)),
    "Basic Materials": ((10, 25), (0.02, 0.05), (-0.05, 0.08), (0.05, 0.15)),
}


def r(lo, hi):
    return random.uniform(lo, hi)


def make_stock(symbol):
    sector = SECTOR_OF.get(symbol, "Other")
    pe_r, dy_r, g_r, m_r = PROFILE.get(sector, ((10, 30), (0, 0.03), (0, 0.1), (0.05, 0.2)))

    # Fake price history: a random walk with a slight drift, 52 weekly points
    start = r(30, 400)
    drift = r(-0.004, 0.008)
    prices, p = [], start
    d = date(2025, 12, 26)
    for _ in range(52):
        p *= math.exp(drift + random.gauss(0, 0.035))
        prices.append([d.isoformat(), round(p, 2)])
        d += timedelta(weeks=1)
    price = prices[-1][1]
    closes = [x[1] for x in prices]

    pe = r(*pe_r)
    shares = r(0.2e9, 3e9)
    market_cap = price * shares
    net_income = market_cap / pe
    margin = r(*m_r)
    fcf = net_income * r(0.7, 1.2)

    # A couple of stocks get "no P/E" (losing money) to test missing values
    if symbol in ("INTC", "BA"):
        pe, fcf = None, -abs(fcf) * 0.3

    return {
        "ticker": symbol,
        "name": symbol.replace(".TO", "") + " (sample)",
        "sector": sector,
        "country": "Canada" if symbol.endswith(".TO") else "US",
        "currency": "CAD" if symbol.endswith(".TO") else "USD",
        "price": price,
        "marketCap": market_cap,
        "pe": pe,
        "forwardPe": pe * r(0.75, 0.95) if pe else None,
        "pb": r(1, 12),
        "dividendYield": r(*dy_r),
        "revenueGrowth": r(*g_r),
        "profitMargin": margin,
        "beta": r(0.5, 1.8),
        "high52": max(closes) * 1.02,
        "low52": min(closes) * 0.98,
        "change1y": closes[-1] / closes[0] - 1,
        "freeCashFlow": fcf,
        "sharesOutstanding": shares,
        "history": prices,
    }


def main():
    out = {
        "updated": "sample data",
        "sample": True,
        "stocks": [make_stock(t) for t in TICKERS],
    }
    path = os.path.join(os.path.dirname(__file__), "..", "data", "stocks.json")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(f"Wrote {len(out['stocks'])} sample stocks to {path}")


if __name__ == "__main__":
    main()
