# tanvir-hasib.github.io

Portfolio of Tanvir Hasib: models of Parkinson’s disease and EEG decoders that run in your browser.

**Live site: https://tanvir-hasib.github.io**

| Model | Question |
|---|---|
| [STN–GPe circuit](https://tanvir-hasib.github.io/stn-gpe/) | What does levodopa change in the basal ganglia? |
| [Whole-brain model](https://tanvir-hasib.github.io/whole-brain/) | How much of levodopa’s effect reaches the cortex? |
| [Fit the circuit](https://tanvir-hasib.github.io/fit-the-circuit/) | Can you fit this patient? |
| [Virtual DBS](https://tanvir-hasib.github.io/virtual-dbs/) | Can deep brain stimulation wait for a β burst? |
| [β-burst localisation](https://tanvir-hasib.github.io/beta-burst/) | When can you trust a β-burst map? |
| [Coupling cascade](https://tanvir-hasib.github.io/pac-cascade/) | Does delta drive the whole cascade? |
| [Shortcut audit](https://tanvir-hasib.github.io/shortcut-audit/) | Is the model reading the brain, or the files? |
| [Motor imagery decoder](https://tanvir-hasib.github.io/motor-imagery/) | Which hand is this person imagining? |

Research demonstrations only, not for diagnosis or treatment decisions.

## Data and licences

Code: MIT. These parts have their own terms:

- STN recordings (fitted values and summary statistics): OpenNeuro ds004998, CC0.
- Cortex: FreeSurfer fsaverage5, via nilearn. Regions: Desikan–Killiany atlas.
- Connectome: Human Connectome Project data from the ENIGMA Toolbox, BSD 3-Clause.
- EEG in `assets/mi-*.js`: EEG Motor Movement/Imagery Dataset, participants S042, S074 and S053, cut to 16 channels, [doi:10.13026/C28G6P](https://doi.org/10.13026/C28G6P), ODC-By 1.0.
- Alzheimer’s model in `assets/audit-weights.js` (weights, group averages and model scores): trained on OpenNeuro [ds004504](https://openneuro.org/datasets/ds004504), Miltiadous et al. (2023), CC0. It gives the same AUCs as the paper (0.805 on BrainLat). A demonstration, not a diagnostic tool.
- DBS patient averages on `virtual-dbs/`: calculated from Wiest et al. (2022), *STN local field potential recordings from awake patients with Parkinson’s, ON and OFF meds, and during 130 Hz DBS*, MRC BNDU, University of Oxford, [doi:10.5287/bodleian:mzJ7YwXvo](https://doi.org/10.5287/bodleian:mzJ7YwXvo), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
