// Draws a price chart as an SVG, with no charting library.
// Each price becomes an (x, y) point: x = position in time, y = price scaled
// to fit the box. Hovering shows the date and price of the nearest point.

function drawPriceChart(container, history, currency) {
  const W = 760, H = 220, PAD_L = 8, PAD_R = 56, PAD_T = 12, PAD_B = 22;
  const prices = history.map((p) => p[1]);
  const min = Math.min(...prices), max = Math.max(...prices);
  const span = max - min || 1;

  // Map index -> x pixel, price -> y pixel (SVG y grows downward, so flip it)
  const x = (i) => PAD_L + (i / (history.length - 1)) * (W - PAD_L - PAD_R);
  const y = (p) => PAD_T + (1 - (p - min) / span) * (H - PAD_T - PAD_B);

  const up = prices[prices.length - 1] >= prices[0];
  const color = up ? "var(--up)" : "var(--down)";
  const line = history.map((p, i) => `${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ");
  const area = `${x(0)},${H - PAD_B} ${line} ${x(history.length - 1)},${H - PAD_B}`;

  container.innerHTML = `
    <div class="chart-wrap">
      <svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <polygon points="${area}" fill="${color}" opacity="0.08"></polygon>
        <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2"
                  vector-effect="non-scaling-stroke"></polyline>
        <line class="hover-line" y1="${PAD_T}" y2="${H - PAD_B}" stroke="var(--line)" visibility="hidden"></line>
        <circle class="hover-dot" r="4" fill="${color}" visibility="hidden"></circle>
        <text x="${W - PAD_R + 6}" y="${y(max) + 4}" fill="var(--muted)" font-size="11" font-family="monospace">${max.toFixed(2)}</text>
        <text x="${W - PAD_R + 6}" y="${y(min) + 4}" fill="var(--muted)" font-size="11" font-family="monospace">${min.toFixed(2)}</text>
        <text x="${PAD_L}" y="${H - 6}" fill="var(--muted)" font-size="11" font-family="monospace">${history[0][0]}</text>
        <text x="${W - PAD_R}" y="${H - 6}" fill="var(--muted)" font-size="11" font-family="monospace" text-anchor="end">${history[history.length - 1][0]}</text>
      </svg>
      <div class="tip" hidden></div>
    </div>`;

  const svg = container.querySelector("svg");
  const dot = svg.querySelector(".hover-dot");
  const vline = svg.querySelector(".hover-line");
  const tip = container.querySelector(".tip");

  svg.addEventListener("mousemove", (e) => {
    const rect = svg.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * W;  // mouse x in SVG units
    const frac = (sx - PAD_L) / (W - PAD_L - PAD_R);
    const i = Math.max(0, Math.min(history.length - 1, Math.round(frac * (history.length - 1))));
    const [date, price] = history[i];

    dot.setAttribute("cx", x(i));
    dot.setAttribute("cy", y(price));
    vline.setAttribute("x1", x(i));
    vline.setAttribute("x2", x(i));
    dot.setAttribute("visibility", "visible");
    vline.setAttribute("visibility", "visible");

    tip.hidden = false;
    tip.textContent = `${date}  ${price.toFixed(2)} ${currency}`;
    const px = (x(i) / W) * rect.width;
    tip.style.left = Math.min(px + 10, rect.width - 150) + "px";
    tip.style.top = "4px";
  });

  svg.addEventListener("mouseleave", () => {
    dot.setAttribute("visibility", "hidden");
    vline.setAttribute("visibility", "hidden");
    tip.hidden = true;
  });
}
