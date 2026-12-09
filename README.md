# Garment factory: which teams miss their target

A Kaggle notebook and a website that shows its results. The site is plain HTML, CSS and JavaScript and runs from the notebook's CSV files, so it needs no server.

```
docs/       the website (GitHub Pages serves this folder)
notebook/   the Kaggle notebook
```

## What the page can do
- Filter the 1,197 team-days by department, incentive, idle time, style changes, overtime, team size, team and day of week. Every number and chart updates, and the filtered rows download as CSV.
- See how each condition lines up with hitting the target, with your other filters applied. Click a bar to filter on it.
- A T-shirt fills to the share of team-days that met target.
- A board shows every team-day as a button (blue met, orange missed). Hover, tap or use the arrow keys to read its work ticket.
- Compare teams, play through the days or scrub them (each day or a 7-day window), and see how far each team-day landed from its target on a measuring-tape scale.

## Data
Productivity Prediction of Garment Employees (UCI 597, CC BY 4.0): 1,197 team-days from one garment factory, January to March 2015. On Kaggle: `ishadss/productivity-prediction-of-garment-employees`. The notebook fixes the "sweing" spelling and a trailing space in the department names, and leaves `wip` empty for finishing teams, who have no work-in-progress counter.

## Re-run it
1. Import `notebook/03_garment_productivity.ipynb` on Kaggle and add the dataset with *Add Input*.
2. Internet off, then *Save Version > Save and Run All*. The last cell writes `project3_outputs.zip`.
3. Put these files in `docs/data/`: `site_garment_clean.csv`, `site_garment_team_rank.csv`, `site_garment_incentive.csv`, `findings_3.txt`.
4. Test locally: `cd docs && python -m http.server 8000`, then open http://localhost:8000.

## Publish
Settings > Pages > *Deploy from a branch* > `main` > `/docs`. Edit `docs/config.js` to add your GitHub and notebook links.

## Limits
- Finishing teams account for most missed targets but have almost no incentive, idle-time or style-change records, so comparisons on those conditions are within sewing only.
- Idle time shows a large gap but on only 18 sewing days. Treat it as a lead.
- The gradient boosting model did not beat "assume the target is met" on average error, so the tables describe what happened and are not a forecast.
- One factory, about ten weeks, observational: incentives are not randomly assigned, so the data shows association, not cause.
