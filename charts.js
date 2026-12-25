/**
 * GoverMate SVG Chart Renderer (zero external chart library needed).
 */

import { formatINR } from "./config.js";

export function renderSeverityBarChart(container, totals) {
  if (!container) return;
  const s = Number(totals.small_count || 0);
  const m = Number(totals.medium_count || 0);
  const l = Number(totals.large_count || 0);
  const maxVal = Math.max(1, s, m, l);

  const items = [
    { label: "Small (Chhota)", count: s, color: "#f59e0b" },
    { label: "Medium", count: m, color: "#f97316" },
    { label: "Large (Bada)", count: l, color: "#ef4444" },
  ];

  container.innerHTML = items
    .map((item) => {
      const pct = Math.round((item.count / maxVal) * 100);
      return `
        <div class="bar-row">
          <div class="bar-label">
            <span>${item.label}</span>
            <strong>${item.count}</strong>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${Math.max(item.count ? 6 : 0, pct)}%; background:${item.color}"></div>
          </div>
        </div>
      `;
    })
    .join("");
}

export function renderVehicleComparison(container, byType) {
  if (!container) return;
  const bike = byType.find((x) => x.vehicle_type === "bike") || { rides: 0, potholes: 0, fine: 0 };
  const car = byType.find((x) => x.vehicle_type === "car") || { rides: 0, potholes: 0, fine: 0 };
  const totalFine = Math.max(1, Number(bike.fine) + Number(car.fine));
  const bikePct = Math.round((Number(bike.fine) / totalFine) * 100);
  const carPct = Math.round((Number(car.fine) / totalFine) * 100);

  container.innerHTML = `
    <div class="split-bar">
      <div class="split-seg bike" style="width:${bikePct}%"></div>
      <div class="split-seg car" style="width:${carPct}%"></div>
    </div>
    <div class="compare-grid">
      <div class="compare-card">
        <span class="dot" style="background:#06b6d4"></span>
        <div>
          <div class="muted small">Bike / Two-Wheeler</div>
          <strong>${formatINR(bike.fine)}</strong>
          <div class="muted tiny">${bike.rides} rides · ${bike.potholes} potholes</div>
        </div>
      </div>
      <div class="compare-card">
        <span class="dot" style="background:#10b981"></span>
        <div>
          <div class="muted small">Car / Four-Wheeler</div>
          <strong>${formatINR(car.fine)}</strong>
          <div class="muted tiny">${car.rides} rides · ${car.potholes} potholes</div>
        </div>
      </div>
    </div>
  `;
}

