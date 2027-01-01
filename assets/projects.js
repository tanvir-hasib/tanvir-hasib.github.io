// Machine learning, deep learning and EEG analysis projects shown on the home page.
// To add one, copy a block, change the text, and save. The page updates itself.
// link (code) and demo (a page on this site) are optional.
const PROJECTS = [
  {
    title: 'Motor imagery brain–computer interface',
    number: '80.2%', caption: 'mean accuracy, trained on day 1 and tested on day 2 (9 people)',
    text: 'Decodes imagined left- and right-hand movement from EEG, with Riemannian decoders and EEGNet. Control analyses showed that EEGNet was partly reading eye movements, and an 8–30 Hz input removed the problem.',
    demo: 'motor-imagery/index.html', demoText: 'Try the live decoder',
    link: 'https://github.com/tanvir-hasib/motor-imagery-bci'
  },
  {
    title: 'Shortcut audit of Alzheimer’s EEG datasets',
    number: '1.00', caption: 'AUC from random noise that kept only each person’s signal amplitude (BrainLat)',
    text: 'Near-perfect Alzheimer’s classification can come from how files were recorded or processed, not from the brain. In two of three public datasets, noise alone separated patients from controls. After removing amplitude and limiting frequencies to 1–30 Hz, a moderate signal remained and transferred between two datasets (AUC 0.81 and 0.88).',
    demo: 'shortcut-audit/index.html', demoText: 'Try to fool the model',
    link: 'https://github.com/tanvir-hasib/alzheimers-eeg-shortcut-audit'
  },
  {
    title: 'Industrial surface-defect detection',
    number: '98.6%', caption: 'mean image AUROC over 15 MVTec AD categories',
    text: 'A PatchCore detector written from scratch in PyTorch, exported to ONNX and TensorRT, and served with FastAPI and Docker. The model takes 1.44 ms per image on an RTX 2080 Ti.',
    link: 'https://github.com/tanvir-hasib/Surface-Defect-Detection'
  },
  {
    title: 'Dyslexia classification with graph networks',
    number: '128', caption: 'EEG channels turned into brain-connectivity graphs',
    text: 'A residual graph convolutional network that separates dyslexic and typical readers from functional connectivity. The manuscript is under review at IEEE Transactions on Biomedical Engineering.'
  },
  {
    title: 'EEG markers of dopamine medication',
    number: '15', caption: 'patients recorded OFF and ON medication, with 16 healthy controls',
    text: 'The analysis code for my MSc thesis. Medication reduced β–γ coupling over the right sensorimotor cortex. Delta–β coupling could not be measured reliably in three-minute recordings.',
    link: 'https://github.com/tanvir-hasib/pd-eeg-pac'
  },
  {
    title: 'Resting EEG across three Parkinson’s cohorts',
    number: '3', caption: 'public cohorts analysed with one unchanged pipeline',
    text: 'Tests which resting EEG differences hold up from one dataset to the next, using random-effects meta-analysis and classifiers tested on cohorts they were not trained on.',
    link: 'https://github.com/tanvir-hasib/pd-eeg-crosssite'
  }
];
