// Simple two-stage DCF (discounted cash flow) model.
//
// Idea: a company is worth the cash it will produce in the future,
// brought back to today's dollars.
//
// Stage 1: grow free cash flow (FCF) at `growth` for `years` years.
// Stage 2: after that, assume it grows forever at `terminalGrowth`
//          (the "terminal value", a growing perpetuity).
// Discount everything back at `discount` (the return investors require).
//
// Simplification: Yahoo's free cash flow figure is already after interest
// payments, so we treat the result as the value of the shares directly
// instead of subtracting debt. Real analyst models are more detailed.

function dcf({ fcf, shares, growth, terminalGrowth, discount, years = 5 }) {
  if (!fcf || fcf <= 0) {
    return { error: "Free cash flow is negative or missing, so a DCF isn't meaningful." };
  }
  if (!shares || shares <= 0) {
    return { error: "Share count missing." };
  }
  if (discount <= terminalGrowth) {
    return { error: "Discount rate must be higher than terminal growth, or the value becomes infinite." };
  }

  const projections = [];
  let cash = fcf;
  let pvFcf = 0;

  for (let t = 1; t <= years; t++) {
    cash = cash * (1 + growth);                   // FCF in year t
    const pv = cash / Math.pow(1 + discount, t);  // its value today
    projections.push({ year: t, fcf: cash, pv });
    pvFcf += pv;
  }

  // Terminal value at the end of year N: FCF(N+1) / (r - g)
  const terminalValue = (cash * (1 + terminalGrowth)) / (discount - terminalGrowth);
  const pvTerminal = terminalValue / Math.pow(1 + discount, years);

  const equityValue = pvFcf + pvTerminal;
  return {
    projections,
    pvFcf,
    terminalValue,
    pvTerminal,
    equityValue,
    perShare: equityValue / shares,
    terminalShare: pvTerminal / equityValue,  // how much of the value is "far future"
  };
}

// Works in the browser (as a global) and in Node (for tests)
if (typeof module !== "undefined") module.exports = { dcf };
