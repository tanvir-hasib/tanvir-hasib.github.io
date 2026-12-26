# tanvir-hasib.github.io

Portfolio and live neural mass model simulators. Plain HTML, CSS and JavaScript: no server, no build step, no libraries.

## Publish it

1. On GitHub, create a **public** repository named exactly `tanvir-hasib.github.io`.
2. Choose **Add file → Upload files** and drag in everything inside this folder, keeping the subfolders.
3. Commit. In **Settings → Pages**, set the source to **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. After a minute or two the site is at `https://tanvir-hasib.github.io`.

To preview it first, double-click `index.html`.

## Links for a CV

- `https://tanvir-hasib.github.io`
- `https://tanvir-hasib.github.io/stn-gpe/`
- `https://tanvir-hasib.github.io/beta-burst/`
- `https://tanvir-hasib.github.io/pac-cascade/`

## Change it

| To change | Edit |
|---|---|
| Machine learning and deep learning projects | `assets/projects.js` (copy a block, change the text) |
| Intro, publications, about, contact | `index.html` |
| A model page | `index.html` in that model's folder |
| Colours and type | the first lines of `assets/site.css` |

To add a model, such as the whole-brain one, copy a model folder, then replace its row on the home page. The row is marked "Whole-brain functional connectivity" in `index.html`.

## Where the models come from

| File | Port of | Check |
|---|---|---|
| `assets/stn-model.js` | `pd-stn-circuit-sbi` v5.1 | Same noise gives the same circuit output to 1 part in 10^13; LFP statistics agree to 5 decimals |
| `assets/burst-model.js` | `beta_burst_sim.ipynb` (offline head model) | Errors follow the reference sweep: about 1 cm at 0 dB and above, failure at -10 dB |
| `assets/pac-model.js` | `pd_pac_neural_mass_final.ipynb` | Reproduces the direction of all three main results |

Data: fitted parameters and summary statistics from OpenNeuro ds004998 (CC0). Cortex: FreeSurfer fsaverage5, via nilearn.
Research demonstrations only, not for diagnosis or treatment decisions. Code: MIT.
