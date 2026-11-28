/**
 * Main Application Entry Point
 * Hydrates editorial metadata, interactive tabs, paper charts, and PyQt5 replay playground.
 */
import { SITE_CONFIG } from "./config.js";
import { TelemetryPlayground } from "./playground.js";
import { PaperCharts } from "./charts.js";

function hydrateMetadata() {
  document.getElementById("hero-venue").textContent = SITE_CONFIG.venueBadge;
  document.getElementById("hero-title").textContent = SITE_CONFIG.paperTitle;
  document.getElementById("hero-subtitle").textContent = SITE_CONFIG.paperSubtitle;
  document.getElementById("hero-affiliations").textContent = SITE_CONFIG.affiliationsNote;

  const authorsEl = document.getElementById("hero-authors");
  authorsEl.innerHTML = SITE_CONFIG.authors
    .map((a) => `<a class="author-item" href="${a.url}" title="${a.affiliation}">${a.name}</a>`)
    .join("");

  const paperEl = document.getElementById("link-paper");
  paperEl.href = SITE_CONFIG.links.paperPdf;
  if (SITE_CONFIG.links.paperPdf.startsWith("http") || SITE_CONFIG.links.paperPdf.endsWith(".pdf")) {
    paperEl.target = "_blank";
    paperEl.rel = "noopener noreferrer";
  }

  const ghEl = document.getElementById("link-github");
  ghEl.href = SITE_CONFIG.links.githubRepo;
  if (SITE_CONFIG.links.githubRepo.startsWith("http")) {
    ghEl.target = "_blank";
    ghEl.rel = "noopener noreferrer";
  }

  const showcaseEl = document.getElementById("link-showcase");
  if (showcaseEl && SITE_CONFIG.links.showcaseRepo) {
    showcaseEl.href = SITE_CONFIG.links.showcaseRepo;
    showcaseEl.target = "_blank";
    showcaseEl.rel = "noopener noreferrer";
  }

  document.getElementById("bibtex-code").textContent = SITE_CONFIG.bibtex;
}

function wireInteractiveTabs(chartsInstance) {
  // Architectural Layer Tabs
  document.querySelectorAll("[data-layer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-layer]").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".layer-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`layer-${btn.dataset.layer}`).classList.add("active");
    });
  });

  // Empirical Results Tabs
  document.querySelectorAll("[data-rtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-rtab]").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".results-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`rtab-${btn.dataset.rtab}`).classList.add("active");
    });
  });

  // Disaggregated Technical Performance Metric Toggles
  document.querySelectorAll("[data-tmetric]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-tmetric]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      chartsInstance.renderTechnicalChart(btn.dataset.tmetric);
    });
  });

  // Qualitative Repo Selector
  const qualSel = document.getElementById("select-qual-repo");
  qualSel.addEventListener("change", () => {
    chartsInstance.renderQualitativeChart(qualSel.value);
  });

  // Original PyQt5 Screenshot Reference Drawer
  const refBtn = document.getElementById("toggle-pyqt-ref");
  const refDrawer = document.getElementById("pyqt-ref-drawer");
  refBtn.addEventListener("click", () => {
    const isHidden = refDrawer.hasAttribute("hidden");
    if (isHidden) {
      refDrawer.removeAttribute("hidden");
      refBtn.textContent = "Hide Original PyQt5 Screenshot";
    } else {
      refDrawer.setAttribute("hidden", "");
      refBtn.textContent = "Compare with Original PyQt5 Screenshot";
    }
  });

  // Copy BibTeX button
  const copyBtn = document.getElementById("btn-copy-bibtex");
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(SITE_CONFIG.bibtex);
      copyBtn.textContent = "Copied ✓";
      setTimeout(() => (copyBtn.textContent = "Copy BibTeX"), 1800);
    } catch {
      copyBtn.textContent = "Select & Copy Above";
    }
  });
}

async function boot() {
  hydrateMetadata();

  try {
    const resp = await fetch("data/telemetry_bundle.json");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const bundle = await resp.json();

    new TelemetryPlayground(bundle.runs);
    const charts = new PaperCharts(bundle.retention_curve);
    wireInteractiveTabs(charts);
  } catch (err) {
    console.error("Failed to load telemetry_bundle.json:", err);
    const disc = document.getElementById("ui-discussion-console");
    if (disc) {
      disc.innerHTML = `<div style="color:#f87171">Could not load <code>data/telemetry_bundle.json</code>. If opening locally, serve via HTTP (e.g. <code>python -m http.server</code> inside <code>LLAMOSC-showcase/</code>) or deploy to GitHub Pages.</div>`;
    }
  }
}

document.addEventListener("DOMContentLoaded", boot);
