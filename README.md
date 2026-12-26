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
- `https://tanvir-hasib.github.io/fit-the-circuit/`
- `https://tanvir-hasib.github.io/virtual-dbs/`
- `https://tanvir-hasib.github.io/beta-burst/`
- `https://tanvir-hasib.github.io/pac-cascade/`
- `https://tanvir-hasib.github.io/motor-imagery/`

Every model page has a **Copy link** button. The link opens the page with the same settings, for example
`https://tanvir-hasib.github.io/stn-gpe/?levodopa=0.5`.

## Change it

| To change | Edit |
|---|---|
| Machine learning and deep learning projects | `assets/projects.js` (copy a block, change the text; `demo` adds a button to a live page) |
| Intro, publications, about, contact | `index.html` |
| A model page | `index.html` in that model's folder |
| Colours and type | the first lines of `assets/site.css` |

To add a model, such as the whole-brain one, copy a model folder, then replace its row on the home page. The row is marked "Whole-brain functional connectivity" in `index.html`.

## Where the models come from

| File | Port of | Check |
|---|---|---|
| `assets/stn-model.js` | `pd-stn-circuit-sbi` v5.1 | Same noise gives the same circuit output to 1 part in 10^13; LFP statistics agree to 5 decimals |
| `assets/dbs-model.js` | New here: transmitter depletion at three STN–GPe connections | With stimulation off, the circuit is unchanged. At 45% strength the mean fall in β above background over 35 hemispheres is 0.109 against 0.110 log10 in patients, which it was matched to |
| `assets/fit-model.js`, `assets/fit-net.js` | New here: a small mixture-density network that infers three circuit settings from a spectrum | Trained on 7,000 simulations; on 1,000 held-out ones, 90% ranges covered the truth 89–90% of the time per setting. The browser code gives the same quantiles as the Python code to within 1.4% of each range |
| `assets/burst-model.js` | `beta_burst_sim.ipynb` (offline head model) | Errors follow the reference sweep: about 1 cm at 0 dB and above, failure at -10 dB |
| `assets/pac-model.js` | `pd_pac_neural_mass_final.ipynb` | Reproduces the direction of all three main results |
| `assets/mi-model.js` | Tangent-space decoder of `motor-imagery-bci` (causal filter, `motor16`, first-10-trial re-centering) | Probabilities agree with Python to 6 decimals on all 103 trials |

The decoder was trained on fold 1-4 people of notebook 03 (84 people) and tested on fold 0 (21 people, mean 66.7%).

EEG in `assets/mi-*.js`: EEG Motor Movement/Imagery Dataset, participants S042, S074, S053 (doi:10.13026/C28G6P), cut to 16 channels, ODC-By 1.0.
Data: fitted parameters and summary statistics from OpenNeuro ds004998 (CC0). Cortex: FreeSurfer fsaverage5, via nilearn.
DBS patient averages on `virtual-dbs/`: calculated from Wiest C, Torrecillos F, Pogosyan A, Baig F, Pereira E, Morgante F, Ashkan K, Tan H (2022), *STN local field potential recordings from awake patients with Parkinson's, ON and OFF meds, and during 130 Hz DBS*, MRC BNDU, University of Oxford, doi:10.5287/bodleian:mzJ7YwXvo. The data and these averages are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), not MIT. No recordings or per-patient values are included.
Research demonstrations only, not for diagnosis or treatment decisions. Code: MIT.
