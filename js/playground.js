/**
 * Interactive PyQt5 Telemetry Replay Studio
 * Recreates LLAMOSC's PyQt5 frontend (run_llamosc_frontend.py / frontend.py)
 * from pre-recorded canonical JSON runs with smooth sub-phase playback.
 */

const AGENT_COLORS = ["#3b82f6", "#f59e0b", "#22c55e", "#ef4444", "#a855f7"];

// Quadrant slot coordinates (percentages inside .quadrant-board)
// Top-left: Discussion, Top-right: Busy, Bottom-left: Available, Bottom-right: Eligible
const QUADRANT_SLOTS = {
  discussion: [
    [14, 22], [26, 17], [38, 24], [19, 38], [33, 39],
  ],
  busy: [
    [75, 25], [64, 18], [85, 20], [68, 37], [82, 37],
  ],
  available: [
    [14, 68], [26, 63], [38, 70], [19, 85], [33, 85],
  ],
  eligible: [
    [62, 68], [75, 63], [86, 70], [68, 85], [82, 85],
  ],
};

// Custom Chart.js plugin to draw horizontal burnout threshold lines on Motivation chart
const burnoutLinesPlugin = {
  id: "burnoutLines",
  afterDatasetsDraw(chart) {
    if (chart.canvas.id !== "chart-sim-mot") return;
    const { ctx, chartArea: { left, right }, scales: { y } } = chart;
    if (!y) return;

    const lines = [
      { val: 3.0, color: "rgba(239, 68, 68, 0.78)", label: "Severe Burnout (3.0)" },
      { val: 4.0, color: "rgba(245, 158, 11, 0.65)", label: "General Burnout (4.0)" },
    ];

    ctx.save();
    lines.forEach((ln) => {
      const yPos = y.getPixelForValue(ln.val);
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = ln.color;
      ctx.lineWidth = 1.25;
      ctx.moveTo(left, yPos);
      ctx.lineTo(right, yPos);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = ln.color;
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = "right";
      ctx.fillText(ln.label, right - 4, yPos - 3);
    });
    ctx.restore();
  },
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatDiffHtml(diffText) {
  if (!diffText || !diffText.trim()) {
    return `<div class="no-diff-notice">⚠ No diff block recorded in this telemetry payload (empty diff after patch marker).</div>`;
  }
  const lines = diffText.split("\n").map((ln) => {
    const safe = escapeHtml(ln);
    if (ln.startsWith("+++") || ln.startsWith("---") || ln.startsWith("diff ") || ln.startsWith("index ")) {
      return `<span class="diff-line diff-meta">${safe}</span>`;
    }
    if (ln.startsWith("@@")) {
      return `<span class="diff-line diff-hunk">${safe}</span>`;
    }
    if (ln.startsWith("+")) {
      return `<span class="diff-line diff-add">${safe}</span>`;
    }
    if (ln.startsWith("-")) {
      return `<span class="diff-line diff-del">${safe}</span>`;
    }
    return `<span class="diff-line">${safe}</span>`;
  });
  return `<div class="diff-block">${lines.join("")}</div>`;
}

export class TelemetryPlayground {
  constructor(runs) {
    this.runs = runs;
    this.currentRun = null;
    this.frames = [];
    this.frameIdx = 0;
    this.prTab = "pr";
    this.isPlaying = false;
    this.speed = 1;
    this.timer = null;

    // Chart instances
    this.chartCQ = null;
    this.chartExp = null;
    this.chartMot = null;

    // Cache DOM nodes
    this.elRepo = document.getElementById("select-repo");
    this.elAlgo = document.getElementById("select-algo");
    this.btnFlipGov = document.getElementById("btn-flip-gov");
    this.elPresets = document.getElementById("preset-bar");
    this.elBadge = document.getElementById("active-run-badge");
    this.elQuickStats = document.getElementById("run-quick-stats");

    this.elScrubber = document.getElementById("timeline-scrubber");
    this.elTicks = document.getElementById("scrubber-ticks");
    this.elPhaseInd = document.getElementById("phase-indicator");
    this.elFrameCnt = document.getElementById("frame-counter");

    this.elTimestep = document.getElementById("ui-timestep");
    this.elPhaseShort = document.getElementById("ui-phase-short");
    this.elEventLog = document.getElementById("ui-event-log");

    this.elDisc = document.getElementById("ui-discussion-console");
    this.elDiscMeta = document.getElementById("disc-meta");
    this.elBids = document.getElementById("ui-bids-strip");
    this.elPR = document.getElementById("ui-pr-console");
    this.elCQLive = document.getElementById("cq-live-badge");

    this.elAvatarLayer = document.getElementById("avatar-layer");
    this.elRoster = document.getElementById("agent-roster");

    this.btnPlay = document.getElementById("btn-play");
    this.btnPrev = document.getElementById("btn-prev");
    this.btnNext = document.getElementById("btn-next");
    this.btnReset = document.getElementById("btn-reset");
    this.btnSpeed = document.getElementById("btn-speed");

    this.bindEvents();
    this.renderPresets();
    this.initCharts();

    // Load default Spotlight run (Decentralized Safety Net on Web Server)
    const defaultRun = this.runs.find((r) => r.spotlight === "safety-net") || this.runs[0];
    this.selectRunById(defaultRun.id, true);
  }

  bindEvents() {
    this.elRepo.addEventListener("change", () => this.onFilterChange());
    this.elAlgo.addEventListener("change", () => this.onFilterChange());
    this.btnFlipGov.addEventListener("click", () => {
      this.elAlgo.value = this.elAlgo.value === "d" ? "a" : "d";
      this.onFilterChange();
    });

    this.elScrubber.addEventListener("input", () => {
      this.pause();
      this.goToFrame(Number(this.elScrubber.value));
    });

    this.btnPlay.addEventListener("click", () => this.togglePlay());
    this.btnReset.addEventListener("click", () => {
      this.pause();
      this.goToFrame(0);
    });
    this.btnPrev.addEventListener("click", () => {
      this.pause();
      this.goToFrame(Math.max(0, this.frameIdx - 1));
    });
    this.btnNext.addEventListener("click", () => {
      this.pause();
      this.goToFrame(Math.min(this.frames.length - 1, this.frameIdx + 1));
    });
    this.btnSpeed.addEventListener("click", () => {
      this.speed = this.speed === 1 ? 2 : 1;
      this.btnSpeed.textContent = `${this.speed}×`;
      if (this.isPlaying) {
        this.pause();
        this.play();
      }
    });

    document.querySelectorAll("[data-prtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-prtab]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.prTab = btn.dataset.prtab;
        this.renderCurrentFrame();
      });
    });
  }

  renderPresets() {
    const spotlights = this.runs.filter((r) => r.spotlight);
    spotlights.forEach((r) => {
      const btn = document.createElement("button");
      btn.className = "preset-pill";
      btn.dataset.runId = r.id;
      btn.title = r.spotlight_desc || r.label;
      const icon = r.algorithm === "d" ? "●" : "▲";
      const color = r.algorithm === "d" ? "#818cf8" : "#fb923c";
      btn.innerHTML = `<span style="color:${color}">${icon}</span> ${escapeHtml(r.spotlight_title)}`;
      btn.addEventListener("click", () => {
        this.pause();
        this.selectRunById(r.id, true);
      });
      this.elPresets.appendChild(btn);
    });
  }

  onFilterChange() {
    this.pause();
    const repo = this.elRepo.value;
    const algo = this.elAlgo.value;
    const match = this.runs.find((r) => r.repo_name === repo && r.algorithm === algo);
    if (match) {
      this.selectRunById(match.id, true);
    }
  }

  selectRunById(runId, jumpToFinal = true) {
    const run = this.runs.find((r) => r.id === runId);
    if (!run) return;
    this.currentRun = run;

    // Sync selectors
    this.elRepo.value = run.repo_name;
    this.elAlgo.value = run.algorithm;

    // Sync spotlight active state
    this.elPresets.querySelectorAll(".preset-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.runId === run.id);
    });

    // Update badge & quick stats
    this.elBadge.textContent = `${run.algorithm === "d" ? "Decentralized" : "Authoritarian"} · ${run.repo_label} (${run.tier_label.split(" ")[0]})`;
    this.elBadge.classList.toggle("pill-auth", run.algorithm === "a");

    const st = run.summary_stats;
    this.elQuickStats.innerHTML = `
      <div class="qstat"><div class="qstat-val">${st.issues_solved}</div><div class="qstat-lbl">Solved</div></div>
      <div class="qstat"><div class="qstat-val">${st.unique_assignees}</div><div class="qstat-lbl">Assignees</div></div>
      <div class="qstat"><div class="qstat-val" style="color:${st.burned_out_count > 0 ? '#f87171' : '#4ade80'}">${st.burned_out_count}/5</div><div class="qstat-lbl">M &lt; 3.0</div></div>
      <div class="qstat"><div class="qstat-val">${st.avg_code_quality.toFixed(2)}</div><div class="qstat-lbl">Avg CQ</div></div>
    `;

    this.buildFrames(run);
    this.ensureAvatars(run);

    // Start at the last frame on initial load so visitors immediately see rich output & full curves
    const targetFrame = jumpToFinal ? this.frames.length - 1 : Math.min(4, this.frames.length - 1);
    this.goToFrame(targetFrame);
  }

  buildFrames(run) {
    const frames = [];
    // Frame 0: Initialization
    frames.push({
      timestep: 0,
      chartIndex: 0,
      phaseCode: "INIT",
      phaseTitle: "Initialization (t = 0)",
      step: null,
      states: Object.fromEntries(run.contributors.map((c) => [c.id, "available"])),
      pending: run.initial_pending,
      solved: { moon_shot: 0, earth_shot: 0, mars_shot: 0 },
      logLines: [
        `Initialized ${run.repo_label} (${run.target_file})`,
        `Governance Mode: ${run.algorithm_label}`,
        `Loaded 5 ContributorAgents & ${run.steps.length} pending issues.`,
      ],
      showDiscussion: false,
      showBids: false,
      showPR: false,
      showReview: false,
    });

    run.steps.forEach((step, idx) => {
      const ts = step.timestep;
      const allocText =
        run.algorithm === "d"
          ? `Selected ${step.selected_contributor} by decentralized peer bidding.`
          : `Selected ${step.selected_contributor} by centralized Maintainer rating.`;

      // Phase 1: Issue Opened & Eligibility Check
      const statesElig = {};
      run.contributors.forEach((c) => {
        statesElig[c.id] = step.eligible_ids.includes(c.id) ? "eligible" : "available";
      });
      frames.push({
        timestep: ts,
        chartIndex: idx,
        phaseCode: "ELIGIBLE",
        phaseTitle: `Timestep ${ts} · Step 1: Eligibility Check (Issue #${step.issue_id})`,
        step,
        states: statesElig,
        pending: step.pending_before,
        solved: step.solved_before,
        logLines: [
          `Simulation timestep: ${ts}`,
          `Current Issue #${step.issue_id} (Difficulty ${step.difficulty}): ${step.issue_title}`,
          `${step.eligible_ids.length} of 5 contributors meet experience threshold (E ≥ D).`,
        ],
        showDiscussion: false,
        showBids: false,
        showPR: false,
        showReview: false,
      });

      // Phase 2: Discussion & Bidding / Maintainer Rating
      const statesDisc = {};
      run.contributors.forEach((c) => {
        statesDisc[c.id] = step.eligible_ids.includes(c.id) ? "discussion" : "available";
      });
      frames.push({
        timestep: ts,
        chartIndex: idx,
        phaseCode: "DISCUSS",
        phaseTitle: `Timestep ${ts} · Step 2: Discussion & ${run.algorithm === "d" ? "Peer Bidding" : "Maintainer Rating"}`,
        step,
        states: statesDisc,
        pending: step.pending_before,
        solved: step.solved_before,
        logLines: [
          `Simulation timestep: ${ts}`,
          `Current Issue #${step.issue_id} (Difficulty ${step.difficulty}): ${step.issue_title}`,
          `Running shared simulate_github_discussion (${step.discussion.length} turns)...`,
          allocText,
        ],
        showDiscussion: true,
        showBids: true,
        showPR: false,
        showReview: false,
      });

      // Phase 3: Docker AutoCodeRover Execution (Busy)
      const statesBusy = {};
      run.contributors.forEach((c) => {
        statesBusy[c.id] = c.id === step.selected_id ? "busy" : "available";
      });
      frames.push({
        timestep: ts,
        chartIndex: idx,
        phaseCode: "ACR BUSY",
        phaseTitle: `Timestep ${ts} · Step 3: Grounded AutoCodeRover Execution`,
        step,
        states: statesBusy,
        pending: step.pending_before,
        solved: step.solved_before,
        logLines: [
          `Simulation timestep: ${ts}`,
          allocText,
          `Provisioning Docker container (acr1) for ${step.selected_contributor}...`,
          `Solved in ${step.resolution_time_sec}s · Pull Request opened for Issue #${step.issue_id}.`,
        ],
        showDiscussion: true,
        showBids: true,
        showPR: true,
        showReview: false,
      });

      // Phase 4: Maintainer Review, Merge & Motivation State Update
      const statesDone = Object.fromEntries(run.contributors.map((c) => [c.id, "available"]));
      frames.push({
        timestep: ts,
        chartIndex: ts,
        phaseCode: "MERGED",
        phaseTitle: `Timestep ${ts} · Step 4–5: Review (Q=${step.code_quality}/5) & State Update`,
        step,
        states: statesDone,
        pending: step.pending_after,
        solved: step.solved_after,
        logLines: [
          `Simulation timestep: ${ts}`,
          allocText,
          `Maintainer merged PR for Issue #${step.issue_id} (Code Quality: ${step.code_quality}/5, Time: ${step.resolution_time_sec}s).`,
          `Updated Contributor Experience, Motivation vectors & Average Code Quality (${step.avg_code_quality}).`,
        ],
        showDiscussion: true,
        showBids: true,
        showPR: true,
        showReview: true,
      });
    });

    this.frames = frames;
    this.elScrubber.max = String(Math.max(0, frames.length - 1));

    // Render tick labels below scrubber
    const tickLabels = ["t=0"];
    run.steps.forEach((s) => tickLabels.push(`Issue #${s.issue_id}`));
    this.elTicks.innerHTML = tickLabels.map((t) => `<span>${t}</span>`).join("");
  }

  ensureAvatars(run) {
    this.elAvatarLayer.innerHTML = "";
    run.contributors.forEach((c, idx) => {
      const dot = document.createElement("div");
      dot.className = "agent-dot";
      dot.id = `agent-dot-${c.id}`;
      dot.style.background = AGENT_COLORS[idx % AGENT_COLORS.length];
      dot.textContent = `C${c.id}`;
      dot.title = c.name;
      this.elAvatarLayer.appendChild(dot);
    });
  }

  goToFrame(idx) {
    this.frameIdx = Math.max(0, Math.min(this.frames.length - 1, idx));
    this.elScrubber.value = String(this.frameIdx);
    this.renderCurrentFrame();
  }

  renderCurrentFrame() {
    const run = this.currentRun;
    const frame = this.frames[this.frameIdx];
    if (!run || !frame) return;

    // Scrubber meta & timestep box
    this.elPhaseInd.textContent = frame.phaseTitle;
    this.elFrameCnt.textContent = `Frame ${this.frameIdx + 1} / ${this.frames.length}`;
    this.elTimestep.textContent = String(frame.timestep);
    this.elPhaseShort.textContent = frame.phaseCode;
    this.elEventLog.textContent = frame.logLines.join("\n");

    // Issue counters
    document.getElementById("cnt-pend-moon").textContent = frame.pending.moon_shot;
    document.getElementById("cnt-pend-earth").textContent = frame.pending.earth_shot;
    document.getElementById("cnt-pend-mars").textContent = frame.pending.mars_shot;
    document.getElementById("cnt-solv-moon").textContent = frame.solved.moon_shot;
    document.getElementById("cnt-solv-earth").textContent = frame.solved.earth_shot;
    document.getElementById("cnt-solv-mars").textContent = frame.solved.mars_shot;

    // Discussion console
    this.renderDiscussion(frame, run);

    // Pull Requests / Review console
    this.renderPRConsole(frame, run);

    // Kinematic Quadrant + Roster
    this.renderKinematicBoard(frame, run);

    // Longitudinal Charts up to frame.chartIndex
    this.updateCharts(run, frame.chartIndex);
  }

  renderDiscussion(frame, run) {
    const step = frame.step;
    if (!step) {
      this.elDiscMeta.textContent = "Awaiting Issue #1";
      this.elDisc.innerHTML = `<div style="color:#64748b">Simulation initialized at t = 0.\nPress <strong>▶ Play</strong> or drag the timeline scrubber to step through issue deliberation, bidding/rating, Docker execution, and review.</div>`;
      this.elBids.innerHTML = `<span style="color:#64748b">Bids / ratings will appear during Step 2 (Governance Allocation).</span>`;
      return;
    }

    if (!frame.showDiscussion) {
      this.elDiscMeta.textContent = `Issue #${step.issue_id} opened`;
      this.elDisc.innerHTML = `
        <div class="term-issue-box">
          <strong>Issue #${step.issue_id} (Difficulty ${step.difficulty})</strong><br/>
          ${escapeHtml(step.issue_title)}
        </div>
        <div style="color:#94a3b8">Checking contributor eligibility (E ≥ ${step.difficulty})...\nEligible agents: ${step.eligible_ids.map((i) => `Contributor_${i}`).join(", ")}</div>
      `;
      this.elBids.innerHTML = `<span style="color:#94a3b8">Eligible pool ready — advancing to shared discussion channel...</span>`;
      return;
    }

    this.elDiscMeta.textContent = `Issue #${step.issue_id} · ${step.discussion.length} turns`;
    let html = `
      <div class="term-issue-box">
        <strong>Issue #${step.issue_id} (Difficulty ${step.difficulty})</strong><br/>
        ${escapeHtml(step.issue_title)}
      </div>
    `;

    step.discussion.forEach((turn) => {
      const isWinner = turn.speaker === step.selected_contributor;
      html += `
        <div class="term-turn">
          <div class="term-turn-hdr">
            <span class="term-speaker">${escapeHtml(turn.speaker)}</span>
            ${turn.experience !== null ? `<span class="term-exp-tag">Exp: ${turn.experience}</span>` : ""}
            ${isWinner ? `<span class="term-winner-tag">✓ Selected</span>` : ""}
          </div>
          <div class="term-turn-body">${escapeHtml(turn.content)}</div>
        </div>
      `;
    });
    this.elDisc.innerHTML = html;

    // Bids / Maintainer Ratings strip
    const label = run.algorithm === "d" ? "Decentralized Self-Bids" : "Maintainer Ratings";
    const entries = Object.entries(step.bids);
    if (entries.length > 0) {
      const chips = entries
        .sort((a, b) => b[1] - a[1])
        .map(([name, val]) => {
          const isWin = name === step.selected_contributor;
          return `<span class="bid-chip ${isWin ? "bid-win" : ""}">${escapeHtml(name)}: ${val}${isWin ? " ★" : ""}</span>`;
        })
        .join("");
      this.elBids.innerHTML = `<div style="color:#94a3b8">${label} (w/ shared M<sub>t</sub>/2 − 3 offset):</div><div class="bids-row">${chips}</div>`;
    } else {
      this.elBids.innerHTML = `<span style="color:#64748b">No bids logged for this issue.</span>`;
    }
  }

  renderPRConsole(frame, run) {
    const step = frame.step;
    if (!step || !frame.showPR) {
      this.elPR.innerHTML = `<div style="color:#64748b">${
        step
          ? `Waiting for ${step.selected_contributor} to execute AutoCodeRover in Docker...`
          : "No pull requests submitted yet."
      }</div>`;
      return;
    }

    if (this.prTab === "review") {
      if (!frame.showReview) {
        this.elPR.innerHTML = `<div style="color:#94a3b8">PR opened by ${step.selected_contributor}. Awaiting Maintainer multi-prompt review and QualityRatingParser (&lt;(\\d)&gt;)...</div>`;
        return;
      }
      this.elPR.innerHTML = `
        <div class="pr-meta-strip">
          <span class="pr-pill pr-pill-ok">Decision: ${step.pr_accepted ? "MERGED" : "REJECTED"}</span>
          <span class="pr-pill">Code Quality: ${step.code_quality} / 5</span>
          <span class="pr-pill">Avg CQ: ${step.avg_code_quality}</span>
        </div>
        <div class="review-body">${escapeHtml(step.pr_review_text || "No review text recorded.")}</div>
      `;
      return;
    }

    // PR & Diff view
    const statusPill = frame.showReview
      ? `<span class="pr-pill pr-pill-ok">✓ Merged · Q = ${step.code_quality}/5</span>`
      : `<span class="pr-pill pr-pill-warn">⏳ Pending Maintainer Review</span>`;
    const diffPill = step.has_diff
      ? `<span class="pr-pill pr-pill-ok">Valid .diff Patch</span>`
      : `<span class="pr-pill pr-pill-warn">Empty Diff Payload</span>`;

    this.elPR.innerHTML = `
      <div class="pr-meta-strip">
        <span class="pr-pill">PR #${step.issue_id} · ${escapeHtml(step.selected_contributor)}</span>
        <span class="pr-pill">⏱ ${step.resolution_time_sec}s</span>
        ${diffPill}
        ${statusPill}
      </div>
      <div class="pr-summary-text">${escapeHtml(step.pr_summary_text)}</div>
      <div style="color:#94a3b8; font-size:0.72rem; margin-bottom:4px;">Code Patch Generated for Pull Request:</div>
      ${formatDiffHtml(step.git_diff)}
    `;
  }

  renderKinematicBoard(frame, run) {
    // Group agents per quadrant to assign clean non-overlapping slots
    const buckets = { discussion: [], busy: [], available: [], eligible: [] };
    run.contributors.forEach((c) => {
      const st = frame.states[c.id] || "available";
      buckets[st].push(c);
    });

    const t = frame.chartIndex;
    Object.entries(buckets).forEach(([quadName, agents]) => {
      const slots = QUADRANT_SLOTS[quadName];
      agents.forEach((c, idx) => {
        const dot = document.getElementById(`agent-dot-${c.id}`);
        if (!dot) return;
        const [x, y] = slots[idx % slots.length];
        dot.style.left = `${x}%`;
        dot.style.top = `${y}%`;

        const curExp = c.experience_series[Math.min(t, c.experience_series.length - 1)];
        const curMot = c.motivation_series[Math.min(t, c.motivation_series.length - 1)];
        dot.classList.toggle("burned-out", curMot < 3.0);
        dot.title = `${c.name} (${quadName.toUpperCase()}) · Exp: ${curExp} · Mot: ${curMot}`;
      });
    });

    // Render live agent roster strip below quadrant
    this.elRoster.innerHTML = run.contributors
      .map((c, idx) => {
        const curExp = c.experience_series[Math.min(t, c.experience_series.length - 1)];
        const curMot = c.motivation_series[Math.min(t, c.motivation_series.length - 1)];
        const burned = curMot < 3.0;
        return `
          <div class="roster-chip ${burned ? "is-burned" : ""}" title="${c.name}: Experience ${curExp}, Motivation ${curMot}">
            <div class="roster-name">
              <span class="roster-swatch" style="background:${AGENT_COLORS[idx % AGENT_COLORS.length]}"></span>
              C${c.id}
            </div>
            <div class="roster-vals">E:${curExp} M:${curMot}</div>
          </div>
        `;
      })
      .join("");
  }

  initCharts() {
    const commonGrid = { color: "rgba(148, 163, 184, 0.12)" };
    const commonTicks = { color: "#94a3b8", font: { family: "JetBrains Mono", size: 10 } };
    const commonLegend = {
      position: "right",
      labels: { color: "#cbd5e1", boxWidth: 10, padding: 6, font: { family: "JetBrains Mono", size: 9.5 } },
    };

    this.chartCQ = new Chart(document.getElementById("chart-sim-cq"), {
      type: "line",
      data: { labels: [], datasets: [] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 280 },
        scales: {
          x: { grid: commonGrid, ticks: commonTicks, title: { display: true, text: "Timestep", color: "#64748b", font: { size: 10 } } },
          y: { min: 0, max: 5.5, grid: commonGrid, ticks: commonTicks, title: { display: true, text: "Quality (1–5)", color: "#64748b", font: { size: 10 } } },
        },
        plugins: { legend: commonLegend },
      },
    });

    this.chartExp = new Chart(document.getElementById("chart-sim-exp"), {
      type: "line",
      data: { labels: [], datasets: [] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 280 },
        scales: {
          x: { grid: commonGrid, ticks: commonTicks },
          y: { min: 0, max: 5.5, grid: commonGrid, ticks: commonTicks },
        },
        plugins: { legend: commonLegend },
      },
    });

    this.chartMot = new Chart(document.getElementById("chart-sim-mot"), {
      type: "line",
      data: { labels: [], datasets: [] },
      plugins: [burnoutLinesPlugin],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 280 },
        scales: {
          x: { grid: commonGrid, ticks: commonTicks },
          y: { min: 0, max: 10.5, grid: commonGrid, ticks: commonTicks },
        },
        plugins: { legend: commonLegend },
      },
    });
  }

  updateCharts(run, maxStepIdx) {
    const totalSteps = run.steps.length;
    const labels = Array.from({ length: totalSteps + 1 }, (_, i) => `t=${i}`);
    const sliceLen = maxStepIdx + 1;

    // Code Quality
    const avgSlice = run.code_quality_avg_series.slice(0, sliceLen);
    const currSlice = run.code_quality_curr_series.slice(0, sliceLen);
    this.elCQLive.textContent = `Avg: ${avgSlice[avgSlice.length - 1].toFixed(2)} / 5`;

    this.chartCQ.data.labels = labels;
    this.chartCQ.data.datasets = [
      {
        label: "Avg Quality",
        data: avgSlice,
        borderColor: "#60a5fa",
        backgroundColor: "rgba(96, 165, 250, 0.12)",
        borderWidth: 2.2,
        tension: 0.25,
        pointRadius: 3.5,
      },
      {
        label: "Current PR",
        data: currSlice,
        borderColor: "#f87171",
        borderDash: [4, 3],
        borderWidth: 1.8,
        tension: 0.2,
        pointRadius: 3.5,
      },
    ];
    this.chartCQ.update("none");

    // Experience
    this.chartExp.data.labels = labels;
    this.chartExp.data.datasets = run.contributors.map((c, idx) => ({
      label: `C${c.id}`,
      data: c.experience_series.slice(0, sliceLen),
      borderColor: AGENT_COLORS[idx % AGENT_COLORS.length],
      borderWidth: 2,
      tension: 0.2,
      pointRadius: 3,
    }));
    this.chartExp.update("none");

    // Motivation
    this.chartMot.data.labels = labels;
    this.chartMot.data.datasets = run.contributors.map((c, idx) => ({
      label: `C${c.id}`,
      data: c.motivation_series.slice(0, sliceLen),
      borderColor: AGENT_COLORS[idx % AGENT_COLORS.length],
      borderWidth: 2,
      tension: 0.25,
      pointRadius: 3,
    }));
    this.chartMot.update("none");
  }

  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      if (this.frameIdx >= this.frames.length - 1) {
        this.goToFrame(0);
      }
      this.play();
    }
  }

  play() {
    this.isPlaying = true;
    this.btnPlay.textContent = "⏸ Pause";
    const intervalMs = this.speed === 1 ? 1600 : 850;
    this.timer = setInterval(() => {
      if (this.frameIdx >= this.frames.length - 1) {
        this.pause();
        return;
      }
      this.goToFrame(this.frameIdx + 1);
    }, intervalMs);
  }

  pause() {
    this.isPlaying = false;
    this.btnPlay.textContent = "▶ Play";
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
