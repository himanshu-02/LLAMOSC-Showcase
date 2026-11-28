"""
Build static JSON telemetry bundle and copy visual assets for the LLAMOSC showcase site.
Run from the base GSoC_24 directory:
    .\\gsoc24\\Scripts\\python.exe LLAMOSC-showcase\\scripts\\build_data.py
"""
import glob
import json
import os
import re
import shutil
import numpy as np

WEBSITE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BASE_DIR = os.path.abspath(os.path.join(WEBSITE_DIR, ".."))
DATA_DIR = os.path.join(WEBSITE_DIR, "data")
ASSETS_DIR = os.path.join(WEBSITE_DIR, "assets")
PAPER_DIR = os.path.join(BASE_DIR, "testing-and-paper")
PYQT_ASSETS_DIR = os.path.join(
    BASE_DIR,
    "OREL-GSoC",
    "Open Source Sustainibility using LLMs",
    "LLAMOSC",
    "scripts",
    "assets",
)

os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)

SELECTED_RUNS = [
    {
        "file": "run_d_web_server_project_20260824_023333.json",
        "id": "web_d_champion",
        "label": "Web Server · Decentralized (Key Run)",
        "spotlight": "safety-net",
        "spotlight_title": "Web Server · Decentralized (CQ 4.0, 0 Burnout)",
        "spotlight_desc": "2 valid regex diffs, 2 distinct assignees, 4.0/5 avg code quality, 310.4s avg resolution, 0/5 burned out.",
    },
    {
        "file": "run_a_web_server_project_20260823_134817.json",
        "id": "web_a_champion",
        "label": "Web Server · Authoritarian (Key Run)",
        "spotlight": None,
    },
    {
        "file": "run_d_markdown_compiler_project_20260824_090252.json",
        "id": "md_d_champion",
        "label": "Markdown Compiler · Decentralized (Key Run)",
        "spotlight": None,
    },
    {
        "file": "run_a_markdown_compiler_project_20260824_065811.json",
        "id": "md_a_champion",
        "label": "Markdown Compiler · Authoritarian (Key Run)",
        "spotlight": "bottleneck",
        "spotlight_title": "Markdown Compiler · Authoritarian (4/5 Burnout)",
        "spotlight_desc": "All 5 agents start at M=4.0; 4/5 drop below M<3.0 (min 1.56) with 2.0/5 avg code quality.",
    },
    {
        "file": "run_d_todo_list_project_20260823_114355.json",
        "id": "todo_d_champion",
        "label": "Todo List · Decentralized (Key Run)",
        "spotlight": "routine",
        "spotlight_title": "Todo List · Decentralized (Min M 3.94, 0 Burnout)",
        "spotlight_desc": "Distributed across 2 assignees with 2 real diffs and 0/5 burned out (mean final M = 5.47).",
    },
    {
        "file": "run_a_todo_list_project_20260817_172546.json",
        "id": "todo_a_champion",
        "label": "Todo List · Authoritarian (Key Run)",
        "spotlight": None,
    },
]

REPO_META = {
    "todo_list_project": {
        "label": "Todo List",
        "difficulty_label": "Easy",
        "tier": "Earth-Shot (Level 1)",
        "target_file": "todo/todo.py",
        "challenge": "CRUD and persistence",
    },
    "web_server_project": {
        "label": "Web Server",
        "difficulty_label": "Medium",
        "tier": "Moon-Shot (Level 3)",
        "target_file": "server/server.py",
        "challenge": "Networking and request handling",
    },
    "markdown_compiler_project": {
        "label": "Markdown Compiler",
        "difficulty_label": "Hard",
        "tier": "Mars-Shot (Level 5)",
        "target_file": "compiler/compiler.py",
        "challenge": "Parsing and regular expressions",
    },
}

DIFF_MARKER = "Code Patch generated Fro the Pull Request :"


def bucket_for_difficulty(diff: int) -> str:
    if diff < 2:
        return "moon_shot"
    elif diff < 4:
        return "earth_shot"
    return "mars_shot"


def parse_role_header(role_str: str):
    m = re.search(r"Contributor_(\d+)\s*\(id\s*:\s*(\d+)\)\s*\(Experience:\s*([\d.]+)\)", role_str)
    if m:
        return {
            "name": f"Contributor_{m.group(1)}",
            "id": int(m.group(2)),
            "experience": float(m.group(3)),
        }
    m2 = re.search(r"Contributor_(\d+)", role_str)
    if m2:
        return {"name": f"Contributor_{m2.group(1)}", "id": int(m2.group(1)), "experience": None}
    return {"name": role_str.strip(), "id": None, "experience": None}


def extract_issue_title_and_desc(system_content: str, issue_id: int):
    cleaned = system_content.strip()
    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]
    title = f"Issue #{issue_id}"
    for ln in lines:
        if ln.lower().startswith("difficulty"):
            continue
        title = re.sub(r"^Issue\s*#?\d+\s*:\s*", "", ln, flags=re.IGNORECASE).strip()
        break
    return title, cleaned


def normalize_run(meta: dict) -> dict:
    path = os.path.join(PAPER_DIR, meta["file"])
    with open(path, "r", encoding="utf-8") as f:
        raw = json.load(f)

    algo = raw["algorithm"]
    repo = raw["repo_name"]
    repo_info = REPO_META[repo]

    issues_solved = raw.get("metrics", {}).get("issues_solved", [])
    discussions = raw.get("discussions", [])
    disc_by_issue = {d["issue_id"]: d for d in discussions}

    num_steps = len(issues_solved)

    # First pass: inspect discussions to recover initial experiences & per-step eligibility
    first_seen_exp = {}
    step_seen_exp = {}  # (step_idx, cid) -> exp
    for idx, iss in enumerate(issues_solved):
        d_obj = disc_by_issue.get(iss["issue_id"], {})
        for turn in d_obj.get("discussion", []):
            if turn.get("role") == "system":
                continue
            parsed = parse_role_header(turn.get("role", ""))
            if parsed["id"] is not None and parsed["experience"] is not None:
                cid = parsed["id"]
                step_seen_exp[(idx, cid)] = parsed["experience"]
                if cid not in first_seen_exp:
                    first_seen_exp[cid] = parsed["experience"]

    # Build normalized contributor series (length = num_steps + 1)
    # Note: In telemetry JSON, motivation_history only appends when an agent participates (eligible) or solves.
    # We align each agent's motivation_history entries to the steps in which they were eligible / selected.
    contributors_raw = raw.get("contributors", {})
    contributor_names = sorted(contributors_raw.keys(), key=lambda s: int(s.split("_")[1]))

    # Determine eligibility per step from bids + discussion turns + assignee
    step_eligibles = []
    for idx, iss in enumerate(issues_solved):
        d_obj = disc_by_issue.get(iss["issue_id"], {})
        elig = set()
        for k in d_obj.get("bids", {}).keys():
            elig.add(int(k))
        for turn in d_obj.get("discussion", []):
            if turn.get("role") != "system":
                p = parse_role_header(turn.get("role", ""))
                if p["id"] is not None:
                    elig.add(p["id"])
        assignee_id = int(iss["assignee"].split("_")[1])
        elig.add(assignee_id)
        step_eligibles.append(sorted(elig))

    contributors_norm = []
    for cname in contributor_names:
        cid = int(cname.split("_")[1])
        c_raw = contributors_raw[cname]
        raw_mots = [round(float(x), 2) for x in c_raw.get("motivation_history", [4.0])]
        final_exp = round(float(c_raw.get("experience_history", 1.0)), 2)

        # Align motivation series to length num_steps + 1
        mot_series = [raw_mots[0]]
        ptr = 1
        for s_idx in range(num_steps):
            if cid in step_eligibles[s_idx] and ptr < len(raw_mots):
                mot_series.append(raw_mots[ptr])
                ptr += 1
            else:
                mot_series.append(mot_series[-1])
        # If any trailing entries remain (e.g., extra update), snap final to actual final motivation
        if raw_mots:
            mot_series[-1] = raw_mots[-1]

        # Reconstruct experience series
        init_exp = first_seen_exp.get(cid, final_exp)
        exp_series = [round(float(init_exp), 2)]
        curr_exp = float(init_exp)
        for s_idx, iss in enumerate(issues_solved):
            # If we have a later observed experience at next step, use it; otherwise if this agent solved this issue, step towards final_exp
            next_obs = step_seen_exp.get((s_idx + 1, cid))
            if next_obs is not None:
                curr_exp = next_obs
            elif iss["assignee"] == cname:
                # ContributorAgent increases experience on accepted PR; cap at final_exp
                gain = min(5.0, round(curr_exp + 0.2 * iss.get("difficulty", 1), 2))
                curr_exp = min(final_exp, gain) if final_exp >= curr_exp else final_exp
            exp_series.append(round(curr_exp, 2))
        exp_series[-1] = final_exp

        contributors_norm.append(
            {
                "id": cid,
                "name": cname,
                "initial_experience": exp_series[0],
                "final_experience": exp_series[-1],
                "experience_series": exp_series,
                "initial_motivation": mot_series[0],
                "final_motivation": mot_series[-1],
                "motivation_series": mot_series,
                "burned_out": mot_series[-1] < 3.0,
            }
        )

    # Compute initial pending counts across issues in this run
    pending = {"moon_shot": 0, "earth_shot": 0, "mars_shot": 0}
    solved = {"moon_shot": 0, "earth_shot": 0, "mars_shot": 0}
    for iss in issues_solved:
        pending[bucket_for_difficulty(int(iss.get("difficulty", 2)))] += 1

    # Code quality series starts at 2.5 just like PyQt5 frontend.py
    code_qal_avg_series = [2.5]
    code_qal_curr_series = [2.5]
    running_q_sum = 0.0

    steps = []
    diffs_present = 0
    for idx, iss in enumerate(issues_solved):
        timestep = idx + 1
        issue_id = iss["issue_id"]
        difficulty = int(iss.get("difficulty", 2))
        bucket = bucket_for_difficulty(difficulty)
        d_obj = disc_by_issue.get(issue_id, {})

        sys_text = ""
        parsed_turns = []
        for turn in d_obj.get("discussion", []):
            if turn.get("role") == "system":
                sys_text = turn.get("content", "")
            else:
                p = parse_role_header(turn.get("role", ""))
                parsed_turns.append(
                    {
                        "speaker": p["name"],
                        "id": p["id"],
                        "experience": p["experience"],
                        "content": turn.get("content", "").strip().strip('"'),
                    }
                )

        issue_title, issue_desc = extract_issue_title_and_desc(sys_text, issue_id)

        approach_full = iss.get("approach_summary", "")
        if DIFF_MARKER in approach_full:
            _, diff_text = approach_full.split(DIFF_MARKER, 1)
            diff_text = diff_text.strip()
        else:
            diff_text = ""
        has_diff = bool(diff_text)
        if has_diff:
            diffs_present += 1

        q = float(iss.get("code_quality", 3))
        running_q_sum += q
        avg_q = round(running_q_sum / timestep, 2)
        code_qal_avg_series.append(avg_q)
        code_qal_curr_series.append(q)

        pending_before = dict(pending)
        solved_before = dict(solved)
        if iss.get("pr_accepted", True):
            pending[bucket] = max(0, pending[bucket] - 1)
            solved[bucket] += 1
        pending_after = dict(pending)
        solved_after = dict(solved)

        bids_clean = {
            f"Contributor_{k}": round(float(v), 2)
            for k, v in d_obj.get("bids", {}).items()
        }

        assignee_name = iss["assignee"]
        assignee_id = int(assignee_name.split("_")[1])

        steps.append(
            {
                "timestep": timestep,
                "issue_id": issue_id,
                "difficulty": difficulty,
                "difficulty_bucket": bucket,
                "issue_title": issue_title,
                "issue_description": issue_desc,
                "eligible_ids": step_eligibles[idx],
                "discussion": parsed_turns,
                "bids": bids_clean,
                "selected_contributor": assignee_name,
                "selected_id": assignee_id,
                "resolution_time_sec": round(float(iss.get("resolution_time_sec", 0)), 1),
                "pr_accepted": bool(iss.get("pr_accepted", True)),
                "code_quality": q,
                "avg_code_quality": avg_q,
                "pr_summary_text": iss.get("pr_summary_text", "").strip(),
                "git_diff": diff_text,
                "has_diff": has_diff,
                "pr_review_text": iss.get("pr_review_text", "").strip(),
                "pending_before": pending_before,
                "solved_before": solved_before,
                "pending_after": pending_after,
                "solved_after": solved_after,
            }
        )

    final_mots = [c["final_motivation"] for c in contributors_norm]
    burned_out_count = sum(1 for m in final_mots if m < 3.0)
    unique_assignees = len(set(s["selected_contributor"] for s in steps))
    mean_res = round(
        sum(s["resolution_time_sec"] for s in steps) / max(1, len(steps)), 1
    )
    avg_cq = round(sum(s["code_quality"] for s in steps) / max(1, len(steps)), 2)

    return {
        "id": meta["id"],
        "source_file": meta["file"],
        "label": meta["label"],
        "spotlight": meta.get("spotlight"),
        "spotlight_title": meta.get("spotlight_title"),
        "spotlight_desc": meta.get("spotlight_desc"),
        "algorithm": algo,
        "algorithm_label": (
            "Authoritarian (Maintainer-Assigned)"
            if algo == "a"
            else "Decentralized (Peer Bidding)"
        ),
        "repo_name": repo,
        "repo_label": repo_info["label"],
        "difficulty_label": repo_info["difficulty_label"],
        "tier_label": repo_info["tier"],
        "target_file": repo_info["target_file"],
        "timestamp": raw.get("timestamp", ""),
        "initial_pending": steps[0]["pending_before"] if steps else pending,
        "code_quality_avg_series": code_qal_avg_series,
        "code_quality_curr_series": code_qal_curr_series,
        "contributors": contributors_norm,
        "steps": steps,
        "summary_stats": {
            "issues_solved": len(steps),
            "diffs_present": diffs_present,
            "unique_assignees": unique_assignees,
            "burned_out_count": burned_out_count,
            "retained_pct": round((5 - burned_out_count) / 5 * 100, 1),
            "avg_code_quality": avg_cq,
            "mean_resolution_sec": mean_res,
        },
    }


def build_retention_curve():
    """
    Compute the exact run-level survival retention curve directly from the
    60 canonical JSON runs (30 Authoritarian, 30 Decentralized; excluding
    the 4 post-hoc debugging runs from 20261013_*).
    Matches plot_retention_safety_net.py & Paper Figure 3 / Table 4 exactly.
    """
    files = sorted(
        f
        for f in glob.glob(os.path.join(PAPER_DIR, "run_*.json"))
        if "20261013" not in os.path.basename(f)
    )
    assert len(files) == 60, f"Expected 60 canonical runs, found {len(files)}"

    thresholds = np.unique(
        np.concatenate([np.linspace(0.0, 10.0, 101), [2.0, 2.5, 3.0, 3.5, 4.0]])
    )

    auth_curves = []
    decen_curves = []
    for fpath in files:
        with open(fpath, "r", encoding="utf-8") as f:
            d = json.load(f)
        final_scores = np.array(
            [
                float(c["motivation_history"][-1])
                for c in d.get("contributors", {}).values()
                if c.get("motivation_history")
            ],
            dtype=float,
        )
        curve = np.array([np.mean(final_scores >= t) * 100.0 for t in thresholds])
        if d["algorithm"] == "a":
            auth_curves.append(curve)
        elif d["algorithm"] == "d":
            decen_curves.append(curve)

    assert len(auth_curves) == 30 and len(decen_curves) == 30
    auth_arr = np.array(auth_curves)
    decen_arr = np.array(decen_curves)

    auth_mean = auth_arr.mean(axis=0)
    decen_mean = decen_arr.mean(axis=0)
    auth_ci = 1.96 * (auth_arr.std(axis=0, ddof=1) / np.sqrt(auth_arr.shape[0]))
    decen_ci = 1.96 * (decen_arr.std(axis=0, ddof=1) / np.sqrt(decen_arr.shape[0]))

    return {
        "thresholds": [round(float(x), 3) for x in thresholds],
        "auth_mean": [round(float(x), 2) for x in auth_mean],
        "auth_lower": [round(float(max(0.0, m - c)), 2) for m, c in zip(auth_mean, auth_ci)],
        "auth_upper": [round(float(min(100.0, m + c)), 2) for m, c in zip(auth_mean, auth_ci)],
        "decen_mean": [round(float(x), 2) for x in decen_mean],
        "decen_lower": [round(float(max(0.0, m - c)), 2) for m, c in zip(decen_mean, decen_ci)],
        "decen_upper": [round(float(min(100.0, m + c)), 2) for m, c in zip(decen_mean, decen_ci)],
    }


def copy_assets():
    # Copy PyQt icons
    for icon in ["moon_shot.png", "earth_shot.png", "mars_shot.png"]:
        src = os.path.join(PYQT_ASSETS_DIR, icon)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(ASSETS_DIR, icon))

    # Copy uploaded high-craft images (or fallback to testing-and-paper/artifacts)
    uploaded_dir = (
        r"C:\Users\himan\.gemini\antigravity\brain\a96f1413-bf0d-490a-9825-0370fd6ef5a1\.user_uploaded"
    )
    arch_src = os.path.join(uploaded_dir, "media_1795843856656_d6f7a0bf.jpg")
    pyqt_src = os.path.join(uploaded_dir, "media_1795843856552_fe97bfc6.jpg")

    if os.path.exists(arch_src):
        shutil.copy2(arch_src, os.path.join(ASSETS_DIR, "architecture_diagram.jpg"))
    if os.path.exists(pyqt_src):
        shutil.copy2(pyqt_src, os.path.join(ASSETS_DIR, "pyqt_dashboard.jpg"))


def main():
    copy_assets()
    runs = [normalize_run(m) for m in SELECTED_RUNS]
    retention_curve = build_retention_curve()

    bundle = {
        "generated_from": "canonical_60_run_dataset",
        "runs": runs,
        "retention_curve": retention_curve,
    }

    out_path = os.path.join(DATA_DIR, "telemetry_bundle.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(bundle, f, indent=2)

    size_kb = os.path.getsize(out_path) / 1024
    print(f"Wrote {out_path} ({size_kb:.1f} KB) with {len(runs)} normalized runs.")
    for r in runs:
        st = r["summary_stats"]
        print(
            f"  - {r['id']:18s} | {r['algorithm']} | {r['repo_label']:17s} | "
            f"issues={st['issues_solved']} diffs={st['diffs_present']} "
            f"assignees={st['unique_assignees']} burned_out={st['burned_out_count']}/5 "
            f"avgCQ={st['avg_code_quality']}"
        )


if __name__ == "__main__":
    main()
