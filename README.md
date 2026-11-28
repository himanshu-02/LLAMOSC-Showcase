# LLAMOSC Showcase — Interactive Research Blog & Telemetry Replay

Static, zero-backend single-page showcase for **Governance as a Safety Net: An LLM Agent-Based Study of Open-Source Community Sustainability** (*SocialAgent@NeurIPS 2026*), ready for **GitHub Pages**.

## Local Preview
From the `LLAMOSC-showcase` directory:
```powershell
python -m http.server 8000
```
Or from the parent `GSoC_24` workspace:
```powershell
.\gsoc24\Scripts\python.exe -m http.server 8000 --directory LLAMOSC-showcase
```
Then open `http://localhost:8000`.

## Updating Paper Metadata (Authors, Venue, Links, BibTeX)
Edit the `SITE_CONFIG` object at the top of [`js/config.js`](js/config.js).

## Regenerating the Telemetry Bundle
If you want to swap which runs from `../testing-and-paper/` appear in the playground, edit `SELECTED_RUNS` in [`scripts/build_data.py`](scripts/build_data.py) and run from the parent `GSoC_24` folder:
```powershell
.\gsoc24\Scripts\python.exe LLAMOSC-showcase\scripts\build_data.py
```

## Deploying to GitHub Pages
1. Commit and push all files in this repository to GitHub (`main` branch).
2. In GitHub → **Settings → Pages**, set **Source** to `Deploy from a branch` → `main` / `/ (root)`.
3. The included `.nojekyll` file ensures GitHub Pages serves all static files cleanly.
