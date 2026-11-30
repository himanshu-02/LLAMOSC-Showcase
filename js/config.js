/**
 * Editable Site Metadata & Paper Configuration
 * Update authors, affiliations, venue, links, and BibTeX in this single file.
 */
export const SITE_CONFIG = {
  paperTitle: "Governance as a Safety Net",
  paperSubtitle: "An LLM Agent-Based Study of Open-Source Community Sustainability",
  frameworkName: "LLAMOSC",
  venueBadge: "SocialAgent@NeurIPS 2026",
  authors: [
    { name: "Sarrah Bastawala*", affiliation: "Orthogonal Research and Education Laboratory", url: "mailto:sarrahbastaw@gmail.com" },
    { name: "Himanshu Chougule*", affiliation: "Orthogonal Research and Education Laboratory", url: "mailto:himanshuchougule3430@gmail.com" },
    { name: "Jesse Parent†", affiliation: "Orthogonal Research and Education Laboratory, Champaign-Urbana, IL", url: "mailto:jesse@jopro.org" },
    { name: "Bradly Alicea‡", affiliation: "Orthogonal Research and Education Laboratory, Champaign-Urbana, IL", url: "mailto:bradly.alicea@outlook.com" },
  ],
  affiliationsNote:
    "Orthogonal Research and Education Laboratory  ·  * Veermata Jijabai Technological Institute (VJTI), Mumbai, India  ·  † JOPRO, Boston, MA & University of California, San Diego, La Jolla, CA  ·  ‡ OpenWorm Foundation, Boston, MA & University of Illinois Urbana-Champaign, IL",
  links: {
    paperPdf: "https://openreview.net/forum?id=0pPqnpXQWx",
    githubRepo: "https://github.com/OREL-group/LLAMOSC",
    showcaseRepo: "https://github.com/himanshu-02/LLAMOSC-Showcase",
    datasetUrl: "https://github.com/OREL-group/LLAMOSC",
  },
  bibtex: `@inproceedings{
bastawala2026governance,
title={Governance as a Safety Net : An {LLM} Agent-Based Study of Open-Source Community Sustainability},
author={Sarrah Bastawala and Himanshu Chougule and Jesse Parent and Bradly Alicea},
booktitle={Second Workshop on Large Language Models for Social Reasoning and Simulation},
year={2026},
url={https://openreview.net/forum?id=0pPqnpXQWx}
}`,
};

/**
 * Exact verified tables from the paper (N = 60 canonical runs, 10 per cell).
 */
export const PAPER_DATA = {
  sensitivitySweep: [
    { threshold: "M < 2.0", label: "Catastrophic Burnout", auth: 86.0, decen: 92.7, delta: "+6.7%", t: 1.817, p: 0.075, sig: false, d: 0.469, ciLow: -0.043, ciHigh: 1.011 },
    { threshold: "M < 2.5", label: "Extreme Depletion", auth: 82.7, decen: 88.7, delta: "+6.0%", t: 1.499, p: 0.140, sig: false, d: 0.387, ciLow: -0.106, ciHigh: 0.898 },
    { threshold: "M < 3.0", label: "Severe Burnout Threshold", auth: 68.7, decen: 81.3, delta: "+12.7%", t: 2.278, p: 0.0267, sig: true, d: 0.588, ciLow: 0.093, ciHigh: 1.127 },
    { threshold: "M < 3.5", label: "Moderate Depletion", auth: 59.3, decen: 64.7, delta: "+5.3%", t: 0.847, p: 0.401, sig: false, d: 0.219, ciLow: -0.300, ciHigh: 0.742 },
    { threshold: "M < 4.0", label: "General Burnout", auth: 47.3, decen: 50.0, delta: "+2.7%", t: 0.456, p: 0.650, sig: false, d: 0.118, ciLow: -0.400, ciHigh: 0.628 },
  ],
  forestPlot: [
    { repo: "Todo List (Easy)", auth: "70.0% ± 21.6%", decen: "74.0% ± 19.0%", delta: "+4.0%", d: 0.197, ciLow: -0.706, ciHigh: 1.209, sig: "ns" },
    { repo: "Web Server (Medium)", auth: "68.0% ± 23.5%", decen: "82.0% ± 19.9%", delta: "+14.0%", d: 0.643, ciLow: -0.219, ciHigh: 1.716, sig: "ns" },
    { repo: "Markdown Compiler (Hard)", auth: "68.0% ± 30.1%", decen: "88.0% ± 14.0%", delta: "+20.0%", d: 0.852, ciLow: 0.000, ciHigh: 1.907, sig: "p = 0.080 (ns)" },
    { repo: "Pooled Overall (N = 60)", auth: "68.7% ± 24.5%", decen: "81.3% ± 18.1%", delta: "+12.7%", d: 0.588, ciLow: 0.093, ciHigh: 1.127, sig: "p = 0.0267*", pooled: true },
  ],
  disaggregated: {
    codeQuality: [
      { repo: "Todo List", tier: "Earth-Shot", auth: 2.72, authSd: 0.54, decen: 3.02, decenSd: 0.40, delta: "+0.30", t: "1.413", p: "0.180 (ns)", sig: false },
      { repo: "Web Server", tier: "Moon-Shot", auth: 2.90, authSd: 0.74, decen: 3.15, decenSd: 0.47, delta: "+0.25", t: "0.898", p: "0.381 (ns)", sig: false },
      { repo: "Markdown Compiler", tier: "Mars-Shot", auth: 2.73, authSd: 0.49, decen: 3.08, decenSd: 0.47, delta: "+0.35", t: "1.642", p: "0.120 (ns)", sig: false },
    ],
    successRate: [
      { repo: "Todo List", tier: "Earth-Shot", auth: 96.7, authSd: 10.5, decen: 93.3, decenSd: 14.1, delta: "−3.3%", t: "0.600", p: "0.557 (ns)", sig: false },
      { repo: "Web Server", tier: "Moon-Shot", auth: 66.7, authSd: 0.0, decen: 66.7, decenSd: 0.0, delta: "+0.0%", t: "—", p: "1.000 (ns)", sig: false },
      { repo: "Markdown Compiler", tier: "Mars-Shot", auth: 96.7, authSd: 10.5, decen: 90.0, decenSd: 22.5, delta: "−6.7%", t: "0.843", p: "0.412 (ns)", sig: false },
    ],
    resolutionTime: [
      { repo: "Todo List", tier: "Earth-Shot", auth: 632.2, authSd: 91.4, decen: 548.9, decenSd: 30.5, delta: "−83.2 s", t: "2.730", p: "0.020*", sig: true },
      { repo: "Web Server", tier: "Moon-Shot", auth: 464.5, authSd: 118.6, decen: 359.3, decenSd: 79.5, delta: "−105.3 s", t: "2.327", p: "0.033*", sig: true },
      { repo: "Markdown Compiler", tier: "Mars-Shot", auth: 464.2, authSd: 25.2, decen: 509.1, decenSd: 132.6, delta: "+44.9 s", t: "1.054", p: "0.318 (ns)", sig: false },
    ],
  },
  qualitativeCoding: {
    todo_list: {
      label: "Todo List (Easy)",
      auth: { coded: 70, DEFER: 42.9, MENTOR: 41.4, CRITIQUE: 1.4, COMPETE: 52.9, COLLAB: 5.7 },
      decen: { coded: 50, DEFER: 46.0, MENTOR: 42.0, CRITIQUE: 4.0, COMPETE: 50.0, COLLAB: 4.0 },
    },
    web_server: {
      label: "Web Server (Medium)",
      auth: { coded: 36, DEFER: 55.6, MENTOR: 8.3, CRITIQUE: 2.8, COMPETE: 58.3, COLLAB: 2.8 },
      decen: { coded: 38, DEFER: 52.6, MENTOR: 28.9, CRITIQUE: 2.6, COMPETE: 36.8, COLLAB: 0.0 },
    },
    markdown_compiler: {
      label: "Markdown Compiler (Hard)",
      auth: { coded: 46, DEFER: 32.6, MENTOR: 30.4, CRITIQUE: 10.9, COMPETE: 45.7, COLLAB: 2.2 },
      decen: { coded: 41, DEFER: 48.8, MENTOR: 17.1, CRITIQUE: 2.4, COMPETE: 53.7, COLLAB: 0.0 },
    },
    totals: {
      turns: 456,
      coded: 281,
      DEFER: { count: 128, pct: 45.6 },
      MENTOR: { count: 85, pct: 30.2 },
      CRITIQUE: { count: 11, pct: 3.9 },
      COMPETE: { count: 140, pct: 49.8 },
      COLLAB: { count: 8, pct: 2.8 },
    },
  },
};
