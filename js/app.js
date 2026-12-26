// Main app: loads the data, applies filters, sorts, and draws the table
// and the stock detail panel.

// ---------- State ----------
// Everything the page shows is calculated from these few variables.
// When anything changes, we call render() and redraw from scratch.
const state = {
  stocks: [],
  preset: "all",
  sortKey: "marketCap",
  sortAsc: false,
};

const AEROSPACE = ["BA", "LMT", "RTX", "GE", "CAE.TO", "BBD-B.TO"];

// Each preset is a name, a plain-English explanation, and a test function.
// A stock passes if test(stock) returns true. Missing values (null) fail.
const PRESETS = {
  all: { label: "All", desc: "Every stock in the universe.", test: () => true },
  value: {
    label: "Value",
    desc: "Cheap relative to earnings and assets: P/E under 15 and price-to-book under 3.",
    test: (s) => s.pe != null && s.pe < 15 && s.pb != null && s.pb < 3,
  },
  dividend: {
    label: "Dividend",
    desc: "Income stocks: dividend yield of 3% or more.",
    test: (s) => s.dividendYield != null && s.dividendYield >= 0.03,
  },
  growth: {
    label: "Growth",
    desc: "Fast growers: revenue up 15%+ year over year with a positive profit margin.",
    test: (s) => s.revenueGrowth != null && s.revenueGrowth >= 0.15 && s.profitMargin > 0,
  },
  momentum: {
    label: "Momentum",
    desc: "Strong recent trend: up 20%+ over the past year and within 10% of the 52-week high.",
    test: (s) => s.change1y != null && s.change1y >= 0.2 && s.high52 && s.price >= 0.9 * s.high52,
  },
  aerospace: {
    label: "Aerospace",
    desc: "Aerospace and defense names: Boeing, Lockheed, RTX, GE Aerospace, CAE, Bombardier.",
    test: (s) => AEROSPACE.includes(s.ticker),
  },
};

// ---------- Formatting helpers ----------
const NA = '<span class="muted">n/a</span>';
const fmtPct = (v, d = 1) => (v == null ? NA : (v * 100).toFixed(d) + "%");
const fmtNum = (v, d = 2) => (v == null ? NA : v.toFixed(d));
function fmtCap(v) {
  if (v == null) return NA;
  if (v >= 1e12) return (v / 1e12).toFixed(2) + "T";
  if (v >= 1e9) return (v / 1e9).toFixed(1) + "B";
  return (v / 1e6).toFixed(0) + "M";
}
const signClass = (v) => (v == null ? "" : v >= 0 ? "up" : "down");
const $ = (id) => document.getElementById(id);

// ---------- Load data ----------
async function init() {
  try {
    const res = await fetch("data/stocks.json", { cache: "no-store" });
    const data = await res.json();
    state.stocks = data.stocks;
    $("updated").textContent = "updated: " + data.updated;
    $("sample-banner").hidden = !data.sample;
  } catch (err) {
    $("updated").textContent = "could not load data";
    document.querySelector("tbody").innerHTML =
      `<tr><td colspan="10" class="empty">Couldn't load data/stocks.json. If you opened the file directly, run a local server instead (see README).</td></tr>`;
    return;
  }

  // Fill the sector dropdown from whatever sectors exist in the data
  const sectors = [...new Set(state.stocks.map((s) => s.sector))].sort();
  $("f-sector").innerHTML += sectors.map((s) => `<option>${s}</option>`).join("");

  buildPresets();
  wireEvents();
  render();
}

function buildPresets() {
  $("presets").innerHTML = Object.entries(PRESETS)
    .map(([key, p]) => `<button data-preset="${key}">${p.label}</button>`)
    .join("");
}

function wireEvents() {
  $("presets").addEventListener("click", (e) => {
    const key = e.target.dataset.preset;
    if (!key) return;
    state.preset = key;
    render();
  });

  // Any filter change redraws the table
  ["f-search", "f-country", "f-sector", "f-pe", "f-yield", "f-growth", "f-cap"].forEach((id) =>
    $(id).addEventListener("input", render)
  );

  $("f-reset").addEventListener("click", () => {
    document.querySelectorAll(".filters input").forEach((i) => (i.value = ""));
    document.querySelectorAll(".filters select").forEach((s) => (s.value = ""));
    state.preset = "all";
    render();
  });

  // Click a column header to sort; click again to flip direction
  document.querySelectorAll("th[data-key]").forEach((th) =>
    th.addEventListener("click", () => {
      const key = th.dataset.key;
      if (state.sortKey === key) state.sortAsc = !state.sortAsc;
      else {
        state.sortKey = key;
        state.sortAsc = key === "ticker" || key === "name" || key === "sector";
      }
      render();
    })
  );

  // Click a row to open the detail panel
  document.querySelector("tbody").addEventListener("click", (e) => {
    const row = e.target.closest("tr[data-ticker]");
    if (row) openDetail(row.dataset.ticker);
  });

  $("overlay").addEventListener("click", (e) => {
    if (e.target.id === "overlay") closeDetail();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDetail();
  });
}

// ---------- Filtering + sorting ----------
function readNumber(id) {
  const v = $(id).value;
  return v === "" ? null : Number(v);
}

function filteredStocks() {
  const q = $("f-search").value.trim().toLowerCase();
  const country = $("f-country").value;
  const sector = $("f-sector").value;
  const maxPe = readNumber("f-pe");
  const minYield = readNumber("f-yield");
  const minGrowth = readNumber("f-growth");
  const minCap = readNumber("f-cap");
  const preset = PRESETS[state.preset];

  return state.stocks.filter((s) => {
    if (!preset.test(s)) return false;
    if (q && !s.ticker.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q)) return false;
    if (country && s.country !== country) return false;
    if (sector && s.sector !== sector) return false;
    // The user types percents (3 = 3%), the data stores decimals (0.03)
    if (maxPe != null && (s.pe == null || s.pe > maxPe)) return false;
    if (minYield != null && (s.dividendYield == null || s.dividendYield * 100 < minYield)) return false;
    if (minGrowth != null && (s.revenueGrowth == null || s.revenueGrowth * 100 < minGrowth)) return false;
    if (minCap != null && (s.marketCap == null || s.marketCap / 1e9 < minCap)) return false;
    return true;
  });
}

function sortStocks(list) {
  const { sortKey: k, sortAsc: asc } = state;
  return list.sort((a, b) => {
    const av = a[k], bv = b[k];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;   // missing values always go to the bottom
    if (bv == null) return -1;
    const cmp = typeof av === "string" ? av.localeCompare(bv) : av - bv;
    return asc ? cmp : -cmp;
  });
}

// ---------- Render ----------
function render() {
  const list = sortStocks(filteredStocks());

  document.querySelectorAll("#presets button").forEach((b) =>
    b.classList.toggle("active", b.dataset.preset === state.preset)
  );
  $("preset-desc").textContent = PRESETS[state.preset].desc;

  document.querySelectorAll("th[data-key]").forEach((th) => {
    th.classList.toggle("sorted", th.dataset.key === state.sortKey);
    th.classList.toggle("asc", th.dataset.key === state.sortKey && state.sortAsc);
  });

  $("count").textContent = `${list.length} of ${state.stocks.length} stocks`;

  const tbody = document.querySelector("tbody");
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="10" class="empty">No stocks match these filters.</td></tr>`;
    return;
  }

  tbody.innerHTML = list
    .map(
      (s) => `
      <tr data-ticker="${s.ticker}">
        <td class="ticker">${s.ticker}</td>
        <td class="hide-sm">${s.name}</td>
        <td class="hide-sm muted">${s.sector}</td>
        <td class="num">${fmtNum(s.price)} <span class="muted">${s.currency}</span></td>
        <td class="num">${fmtCap(s.marketCap)}</td>
        <td class="num">${fmtNum(s.pe, 1)}</td>
        <td class="num">${fmtPct(s.dividendYield, 2)}</td>
        <td class="num hide-sm ${signClass(s.revenueGrowth)}">${fmtPct(s.revenueGrowth)}</td>
        <td class="num hide-sm">${fmtPct(s.profitMargin)}</td>
        <td class="num ${signClass(s.change1y)}">${fmtPct(s.change1y)}</td>
      </tr>`
    )
    .join("");
}

// ---------- Detail panel ----------
function openDetail(ticker) {
  const s = state.stocks.find((x) => x.ticker === ticker);
  if (!s) return;

  const range52 =
    s.high52 && s.low52 ? `${fmtNum(s.low52)} to ${fmtNum(s.high52)}` : NA;

  $("panel").innerHTML = `
    <button class="close" aria-label="Close">×</button>
    <h2>${s.ticker}<span class="name">${s.name}</span></h2>
    <div class="muted">${s.sector} · ${s.country}</div>
    <div class="price-line">${fmtNum(s.price)}<small>${s.currency}</small>
      <small class="${signClass(s.change1y)}">${fmtPct(s.change1y)} 1Y</small></div>

    <div id="chart"></div>

    <h3>Key stats</h3>
    <div class="stats">
      ${stat("Market cap", fmtCap(s.marketCap))}
      ${stat("P/E (trailing)", fmtNum(s.pe, 1))}
      ${stat("P/E (forward)", fmtNum(s.forwardPe, 1))}
      ${stat("Price / book", fmtNum(s.pb, 2))}
      ${stat("Dividend yield", fmtPct(s.dividendYield, 2))}
      ${stat("Revenue growth", fmtPct(s.revenueGrowth))}
      ${stat("Profit margin", fmtPct(s.profitMargin))}
      ${stat("Beta", fmtNum(s.beta, 2))}
      ${stat("52-week range", range52)}
      ${stat("Free cash flow", fmtCap(s.freeCashFlow))}
    </div>

    <h3>DCF valuation</h3>
    <div id="dcf-section"></div>`;

  $("panel").querySelector(".close").addEventListener("click", closeDetail);
  if (s.history && s.history.length > 1) drawPriceChart($("chart"), s.history, s.currency);
  renderDcfSection(s);
  $("overlay").hidden = false;
}

function stat(k, v) {
  return `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`;
}

function closeDetail() {
  $("overlay").hidden = true;
}

function renderDcfSection(s) {
  const box = $("dcf-section");

  // Banks and insurers: their "cash flow" is mostly customer money moving
  // around, so analysts value them with P/E or P/B instead of a DCF.
  if (s.sector === "Financial Services") {
    box.innerHTML = `<div class="warn">DCF isn't a good fit for banks and insurers, since their cash flows mix in customer deposits and loans. Analysts usually value them with P/E and price-to-book instead (see key stats above).</div>`;
    return;
  }

  // Starting guess for growth: last year's revenue growth, kept between 0% and 20%
  const g0 = Math.round(Math.min(Math.max(s.revenueGrowth ?? 0.05, 0), 0.2) * 100);

  box.innerHTML = `
    <div class="dcf">
      <div class="sliders">
        <label>FCF growth, years 1 to 5 <span id="v-g"></span>
          <input type="range" id="s-g" min="-5" max="30" step="0.5" value="${g0}"></label>
        <label>Discount rate (required return) <span id="v-r"></span>
          <input type="range" id="s-r" min="5" max="15" step="0.25" value="9"></label>
        <label>Terminal growth (forever, after year 5) <span id="v-t"></span>
          <input type="range" id="s-t" min="0" max="4" step="0.25" value="2.5"></label>
        <p class="note">Starting FCF: <b>${fmtCap(s.freeCashFlow)}</b> ${s.currency}.
          The starting growth guess is last year's revenue growth, capped at 20%.
          Move the sliders to see how sensitive the value is to each assumption.</p>
      </div>
      <div class="dcf-out" id="dcf-out"></div>
    </div>`;

  const update = () => {
    const g = Number($("s-g").value) / 100;
    const r = Number($("s-r").value) / 100;
    const t = Number($("s-t").value) / 100;
    $("v-g").textContent = (g * 100).toFixed(1) + "%";
    $("v-r").textContent = (r * 100).toFixed(2) + "%";
    $("v-t").textContent = (t * 100).toFixed(2) + "%";

    const res = dcf({
      fcf: s.freeCashFlow,
      shares: s.sharesOutstanding,
      growth: g,
      terminalGrowth: t,
      discount: r,
    });

    if (res.error) {
      $("dcf-out").innerHTML = `<div class="warn">${res.error}</div>`;
      return;
    }

    const upside = res.perShare / s.price - 1;
    $("dcf-out").innerHTML = `
      <div class="muted">Fair value per share</div>
      <div class="fair">${res.perShare.toFixed(2)} <span class="muted" style="font-size:14px">${s.currency}</span></div>
      <div class="upside ${signClass(upside)}">${upside >= 0 ? "+" : ""}${(upside * 100).toFixed(1)}% vs price ${fmtNum(s.price)}</div>
      <table>
        ${res.projections
          .map((p) => `<tr><td class="muted">Year ${p.year} FCF</td><td class="num">${fmtCap(p.fcf)}</td><td class="num muted">PV ${fmtCap(p.pv)}</td></tr>`)
          .join("")}
        <tr><td class="muted">Terminal value</td><td class="num">${fmtCap(res.terminalValue)}</td><td class="num muted">PV ${fmtCap(res.pvTerminal)}</td></tr>
      </table>
      <p class="note">${(res.terminalShare * 100).toFixed(0)}% of this value comes from the terminal value (cash flows after year 5).</p>`;
  };

  ["s-g", "s-r", "s-t"].forEach((id) => $(id).addEventListener("input", update));
  update();
}

init();
