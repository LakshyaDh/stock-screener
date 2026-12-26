// Checks the DCF against numbers worked out by hand.
// Run with: node tests/dcf.test.js
const assert = require("assert");
const { dcf } = require("../js/dcf.js");

// Case 1: no growth, 10% discount, 0% terminal growth.
// A flat $100/yr forever is worth 100 / 0.10 = $1000, no matter the split.
let r = dcf({ fcf: 100, shares: 1, growth: 0, terminalGrowth: 0, discount: 0.1 });
assert(Math.abs(r.perShare - 1000) < 1e-6, "flat perpetuity should be 1000");

// Case 2: growth equals terminal growth, so it's one growing perpetuity:
// value = FCF1 / (r - g) = 100 * 1.03 / (0.10 - 0.03) = 1471.43
r = dcf({ fcf: 100, shares: 1, growth: 0.03, terminalGrowth: 0.03, discount: 0.1 });
assert(Math.abs(r.perShare - 1471.4286) < 1e-3, "growing perpetuity check");

// Case 3: per-share value scales with share count
r = dcf({ fcf: 100, shares: 10, growth: 0, terminalGrowth: 0, discount: 0.1 });
assert(Math.abs(r.perShare - 100) < 1e-6, "shares divide value");

// Case 4: bad inputs give an error, not a crazy number
assert(dcf({ fcf: -5, shares: 1, growth: 0, terminalGrowth: 0, discount: 0.1 }).error);
assert(dcf({ fcf: 100, shares: 1, growth: 0, terminalGrowth: 0.1, discount: 0.1 }).error);

console.log("All DCF tests passed.");
