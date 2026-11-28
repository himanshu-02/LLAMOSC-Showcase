/**
 * Interactive Empirical Paper Charts (N = 60 Canonical Runs)
 * Renders Figures 3, 4, 5 and Tables 3, 4, 5, 7 with exact paper numbers.
 */
import { PAPER_DATA } from "./config.js";

const COLOR_DECEN = "#3730a3";
const COLOR_DECEN_FILL = "rgba(55, 48, 163, 0.14)";
const COLOR_AUTH = "#d95f02";
const COLOR_AUTH_FILL = "rgba(217, 95, 2, 0.14)";

// Plugin for Figure 3 vertical threshold annotations (M = 3.0 and M = 4.0)
const retentionAnnotationsPlugin = {
  id: "retentionAnnotations",
  afterDatasetsDraw(chart) {
    if (chart.canvas.id !== "chart-retention") return;
    const { ctx, chartArea: { top, bottom }, scales: { x, y } } = chart;
    if (!x || !y) return;

    const drawMarker = (val, color, label, decenVal, authVal) => {
      const px = x.getPixelForValue(val);
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.moveTo(px, top);
      ctx.lineTo(px, bottom);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.font = '600 11px "Inter", sans-serif';
      ctx.textAlign = "left";
      ctx.fillText(label, px + 6, top + (val === 3.0 ? 16 : 34));

      // Dots + value labels
      const pyDec = y.getPixelForValue(decenVal);
      const pyAuth = y.getPixelForValue(authVal);
      ctx.fillStyle = COLOR_DECEN;
      ctx.beginPath();
      ctx.arc(px, pyDec, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(`${decenVal}%`, px + 7, pyDec - 4);

      ctx.fillStyle = COLOR_AUTH;
      ctx.beginPath();
      ctx.arc(px, pyAuth, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(`${authVal}%`, px + 7, pyAuth + 12);
      ctx.restore();
    };

    drawMarker(3.0, "#dc2626", "Severe Burnout (M = 3.0)", 81.3, 68.7);
    drawMarker(4.0, "#d97706", "General Burnout (M = 4.0)", 50.0, 47.3);
  },
};

// Plugin for Figure 5 horizontal Forest Plot whiskers & null line
const forestWhiskersPlugin = {
  id: "forestWhiskers",
  afterDatasetsDraw(chart) {
    if (chart.canvas.id !== "chart-forest") return;
    const { ctx, chartArea: { top, bottom }, scales: { x, y } } = chart;
    if (!x || !y) return;

    ctx.save();
    // Vertical d = 0 line
    const xZero = x.getPixelForValue(0);
    ctx.beginPath();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 1.5;
    ctx.moveTo(xZero, top);
    ctx.lineTo(xZero, bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#dc2626";
    ctx.font = '600 10.5px "JetBrains Mono", monospace';
    ctx.fillText("No effect (d = 0)", xZero + 6, top + 14);

    // Draw CI whiskers & point markers
    const rows = PAPER_DATA.forestPlot;
    rows.forEach((row, idx) => {
      const py = y.getPixelForValue(idx);
      const pxLow = x.getPixelForValue(row.ciLow);
      const pxHigh = x.getPixelForValue(row.ciHigh);
      const pxMid = x.getPixelForValue(row.d);

      const strokeColor = row.pooled ? "#14171f" : COLOR_DECEN;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = row.pooled ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.moveTo(pxLow, py);
      ctx.lineTo(pxHigh, py);
      ctx.stroke();

      // End caps
      ctx.beginPath();
      ctx.moveTo(pxLow, py - 5);
      ctx.lineTo(pxLow, py + 5);
      ctx.moveTo(pxHigh, py - 5);
      ctx.lineTo(pxHigh, py + 5);
      ctx.stroke();

      // Point estimate (diamond for pooled, circle for repo)
      ctx.fillStyle = strokeColor;
      if (row.pooled) {
        ctx.beginPath();
        ctx.moveTo(pxMid, py - 8);
        ctx.lineTo(pxMid + 8, py);
        ctx.lineTo(pxMid, py + 8);
        ctx.lineTo(pxMid - 8, py);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pxMid, py, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Value label
      ctx.fillStyle = "#334155";
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.fillText(`d = ${row.d.toFixed(3)}`, pxHigh + 8, py + 4);
    });
    ctx.restore();
  },
};

export class PaperCharts {
  constructor(retentionCurve) {
    this.retentionCurve = retentionCurve;
    this.techChart = null;
    this.qualChart = null;

    this.renderRetentionCurve();
    this.renderForestPlot();
    this.renderSensitivityChart();
    this.renderTechnicalChart("codeQuality");
    this.renderQualitativeChart("web_server");
  }

  renderRetentionCurve() {
    const rc = this.retentionCurve;
    const toPts = (ys) => rc.thresholds.map((t, i) => ({ x: t, y: ys[i] }));

    new Chart(document.getElementById("chart-retention"), {
      type: "line",
      plugins: [retentionAnnotationsPlugin],
      data: {
        datasets: [
          {
            label: "Decentralized 95% CI Upper",
            data: toPts(rc.decen_upper),
            borderColor: "transparent",
            pointRadius: 0,
            fill: false,
          },
          {
            label: "Decentralized (Peer Bidding)",
            data: toPts(rc.decen_mean),
            borderColor: COLOR_DECEN,
            backgroundColor: COLOR_DECEN_FILL,
            borderWidth: 2.6,
            pointRadius: 0,
            fill: "-1",
            stepped: true,
          },
          {
            label: "Decentralized 95% CI Lower",
            data: toPts(rc.decen_lower),
            borderColor: "transparent",
            backgroundColor: COLOR_DECEN_FILL,
            pointRadius: 0,
            fill: "-1",
            stepped: true,
          },
          {
            label: "Authoritarian 95% CI Upper",
            data: toPts(rc.auth_upper),
            borderColor: "transparent",
            pointRadius: 0,
            fill: false,
          },
          {
            label: "Authoritarian (Maintainer-Assigned)",
            data: toPts(rc.auth_mean),
            borderColor: COLOR_AUTH,
            backgroundColor: COLOR_AUTH_FILL,
            borderWidth: 2.6,
            pointRadius: 0,
            fill: "-1",
            stepped: true,
          },
          {
            label: "Authoritarian 95% CI Lower",
            data: toPts(rc.auth_lower),
            borderColor: "transparent",
            backgroundColor: COLOR_AUTH_FILL,
            pointRadius: 0,
            fill: "-1",
            stepped: true,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: {
          x: {
            type: "linear",
            min: 0,
            max: 10,
            title: { display: true, text: "Contributor Motivation Score Threshold (0 – 10)", font: { weight: "600" } },
            grid: { color: "rgba(15, 23, 42, 0.06)" },
          },
          y: {
            min: 0,
            max: 105,
            title: { display: true, text: "% Contributors With Final Motivation ≥ Threshold", font: { weight: "600" } },
            grid: { color: "rgba(15, 23, 42, 0.06)" },
          },
        },
        plugins: {
          legend: {
            labels: {
              filter: (item) => !item.text.includes("95% CI"),
              usePointStyle: true,
            },
          },
          tooltip: {
            filter: (ctx) => !ctx.dataset.label.includes("95% CI"),
            callbacks: {
              title: (items) => `Threshold M ≥ ${Number(items[0].parsed.x).toFixed(2)}`,
              label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}%`,
            },
          },
        },
      },
    });
  }

  renderForestPlot() {
    const rows = PAPER_DATA.forestPlot;
    new Chart(document.getElementById("chart-forest"), {
      type: "scatter",
      plugins: [forestWhiskersPlugin],
      data: {
        datasets: [
          {
            label: "Cohen's d (Decentralized − Authoritarian)",
            data: rows.map((r, i) => ({ x: r.d, y: i, meta: r })),
            pointRadius: 8,
            pointBackgroundColor: "transparent",
            pointBorderColor: "transparent",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            min: -1.0,
            max: 2.35,
            title: { display: true, text: "Standardized Effect Size Cohen's d (Positive = Decentralized Retains More)", font: { weight: "600" } },
            grid: { color: "rgba(15, 23, 42, 0.06)" },
          },
          y: {
            min: -0.6,
            max: 3.6,
            reverse: true,
            ticks: {
              stepSize: 1,
              callback: (val) => (rows[val] ? rows[val].repo : ""),
              font: { weight: "600", size: 12 },
            },
            grid: { display: false },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const r = ctx.raw.meta;
                return `${r.repo}: d = ${r.d.toFixed(3)}, 95% CI [${r.ciLow.toFixed(3)}, ${r.ciHigh.toFixed(3)}] (${r.sig})`;
              },
            },
          },
        },
      },
    });
  }

  renderSensitivityChart() {
    const sweep = PAPER_DATA.sensitivitySweep;
    new Chart(document.getElementById("chart-sensitivity"), {
      type: "bar",
      data: {
        labels: sweep.map((s) => s.threshold),
        datasets: [
          {
            type: "bar",
            label: "Retention Advantage Δ (%)",
            data: sweep.map((s) => Number((s.decen - s.auth).toFixed(1))),
            backgroundColor: sweep.map((s) => (s.sig ? COLOR_DECEN : "rgba(79, 70, 229, 0.45)")),
            borderRadius: 6,
            yAxisID: "y",
          },
          {
            type: "line",
            label: "Welch's p-value",
            data: sweep.map((s) => s.p),
            borderColor: "#dc2626",
            backgroundColor: "#dc2626",
            borderWidth: 2.4,
            pointRadius: 5,
            tension: 0.2,
            yAxisID: "y1",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            position: "left",
            min: 0,
            max: 16,
            title: { display: true, text: "Retention Advantage Δ (pp)", font: { weight: "600" } },
            grid: { color: "rgba(15, 23, 42, 0.06)" },
          },
          y1: {
            position: "right",
            min: 0,
            max: 0.75,
            title: { display: true, text: "Welch's t-test p-value", color: "#dc2626", font: { weight: "600" } },
            grid: { drawOnChartArea: false },
          },
        },
        plugins: {
          tooltip: {
            callbacks: {
              afterBody: (items) => {
                const idx = items[0].dataIndex;
                const s = sweep[idx];
                return `Auth: ${s.auth}% | Decen: ${s.decen}% | d = ${s.d}`;
              },
            },
          },
        },
      },
    });
  }

  renderTechnicalChart(metricKey) {
    const metaMap = {
      codeQuality: {
        title: "Disaggregated Code Quality Across Difficulty Tiers (Table 3)",
        sub: "Mean quality rating (1–5 scale) per run · Decentralized leads by +0.25 to +0.35 across every tier.",
        yLabel: "Code Quality Score (1–5)",
        yMax: 4.2,
      },
      resolutionTime: {
        title: "Mean Issue Resolution Time in Seconds (Table 3)",
        sub: "Lower is faster · Decentralized is significantly faster on Todo (−83.2 s, p=0.020*) & Web Server (−105.3 s, p=0.033*).",
        yLabel: "Resolution Time (seconds)",
        yMax: 750,
      },
      successRate: {
        title: "Task Success Rate — % of 3 Issues Solved (Table 3)",
        sub: "Functional delivery remains statistically comparable across both governance topologies.",
        yLabel: "Task Success Rate (%)",
        yMax: 110,
      },
    };

    const rows = PAPER_DATA.disaggregated[metricKey];
    const info = metaMap[metricKey];
    document.getElementById("tech-chart-title").textContent = info.title;
    document.getElementById("tech-chart-sub").textContent = info.sub;

    if (this.techChart) this.techChart.destroy();
    this.techChart = new Chart(document.getElementById("chart-technical"), {
      type: "bar",
      data: {
        labels: rows.map((r) => `${r.repo}\n(${r.tier})`),
        datasets: [
          {
            label: "Authoritarian (Maintainer-Assigned)",
            data: rows.map((r) => r.auth),
            backgroundColor: "rgba(217, 95, 2, 0.82)",
            borderRadius: 6,
          },
          {
            label: "Decentralized (Peer Bidding)",
            data: rows.map((r) => r.decen),
            backgroundColor: "rgba(55, 48, 163, 0.88)",
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            max: info.yMax,
            title: { display: true, text: info.yLabel, font: { weight: "600" } },
            grid: { color: "rgba(15, 23, 42, 0.06)" },
          },
        },
        plugins: {
          tooltip: {
            callbacks: {
              afterBody: (items) => {
                const r = rows[items[0].dataIndex];
                return `Δ = ${r.delta} | Welch's t = ${r.t} | p = ${r.p}`;
              },
            },
          },
        },
      },
    });
  }

  renderQualitativeChart(repoKey) {
    const q = PAPER_DATA.qualitativeCoding[repoKey];
    const acts = ["DEFER", "MENTOR", "CRITIQUE", "COMPETE", "COLLAB"];

    if (this.qualChart) this.qualChart.destroy();
    this.qualChart = new Chart(document.getElementById("chart-qualitative"), {
      type: "bar",
      data: {
        labels: acts,
        datasets: [
          {
            label: `Authoritarian (${q.auth.coded} coded turns)`,
            data: acts.map((a) => q.auth[a]),
            backgroundColor: "rgba(217, 95, 2, 0.82)",
            borderRadius: 6,
          },
          {
            label: `Decentralized (${q.decen.coded} coded turns)`,
            data: acts.map((a) => q.decen[a]),
            backgroundColor: "rgba(55, 48, 163, 0.88)",
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            max: 70,
            title: { display: true, text: "% of Coded Discussion Turns", font: { weight: "600" } },
            grid: { color: "rgba(15, 23, 42, 0.06)" },
          },
        },
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}%`,
            },
          },
        },
      },
    });
  }
}
