export type EKGCard = {
  id: string;
  imageUrl: string;
  options: string[];
  correctAnswer: string;
  difficultyClass: number;
  aiExplanation: string;
};

export const mockEKGCards: EKGCard[] = [
  {
    id: "ekg-001",
    imageUrl: "/ecg/normal_sinus.png",
    options: [
      "Normal Sinus Rhythm",
      "Atrial Fibrillation",
      "Ventricular Tachycardia",
      "1st Degree AV Block",
    ],
    correctAnswer: "Normal Sinus Rhythm",
    difficultyClass: 1,
    aiExplanation:
      "This is a classic Normal Sinus Rhythm (NSR). Key features include: a regular rate of 60–100 bpm, a P wave preceding every QRS complex, a consistent PR interval of 120–200 ms, and a narrow QRS complex (<120 ms). The axis is normal. No ectopic beats are observed. This pattern reflects normal impulse initiation at the SA node with intact AV conduction.",
  },
  {
    id: "ekg-002",
    imageUrl: "/ecg/afib.png",
    options: [
      "Atrial Flutter",
      "Atrial Fibrillation",
      "Normal Sinus Rhythm",
      "Multifocal Atrial Tachycardia",
    ],
    correctAnswer: "Atrial Fibrillation",
    difficultyClass: 1,
    aiExplanation:
      "This strip demonstrates Atrial Fibrillation (AF). The hallmarks are: an irregularly irregular ventricular rhythm with no discernible P waves, replaced by chaotic fibrillatory baseline activity (best seen in V1). The ventricular rate is variable. AF arises from disorganised electrical activity in the atria (typically >350 impulses/min), preventing coordinated atrial contraction. It significantly increases thromboembolic risk.",
  },
  {
    id: "ekg-003",
    imageUrl: "/ecg/vt.png",
    options: [
      "Accelerated Idioventricular Rhythm",
      "Supraventricular Tachycardia",
      "Ventricular Tachycardia",
      "Atrial Fibrillation with aberrancy",
    ],
    correctAnswer: "Ventricular Tachycardia",
    difficultyClass: 2,
    aiExplanation:
      "This strip shows Ventricular Tachycardia (VT) — a wide-complex tachycardia at a rate >100 bpm originating below the bundle of His. Key features: wide QRS (>120 ms), AV dissociation, fusion beats, and a monomorphic morphology. VT is a life-threatening arrhythmia requiring urgent assessment. Differentiation from SVT with aberrancy uses criteria such as Brugada algorithm or Josephson's sign.",
  },
  {
    id: "ekg-004",
    imageUrl: "/ecg/stemi.png",
    options: [
      "Benign Early Repolarisation",
      "Left Bundle Branch Block",
      "STEMI — Anterior",
      "Pericarditis",
    ],
    correctAnswer: "STEMI — Anterior",
    difficultyClass: 2,
    aiExplanation:
      "This ECG demonstrates ST-Elevation Myocardial Infarction (STEMI) in the anterior territory (V1–V4). Findings include ≥1 mm ST elevation in contiguous leads, hyperacute T waves, and evolving Q waves in V2–V3. This pattern indicates occlusion of the left anterior descending (LAD) artery. Immediate reperfusion therapy (primary PCI or thrombolysis) is indicated. Time-to-balloon is the critical determinant of myocardial salvage.",
  },
  {
    id: "ekg-005",
    imageUrl: "/ecg/avblock2.png",
    options: [
      "1st Degree AV Block",
      "Mobitz Type I (Wenckebach)",
      "Mobitz Type II",
      "Complete Heart Block",
    ],
    correctAnswer: "Mobitz Type I (Wenckebach)",
    difficultyClass: 3,
    aiExplanation:
      "This strip shows Mobitz Type I (Wenckebach) second-degree AV block. The PR interval progressively lengthens with each beat until a P wave is non-conducted and a QRS is dropped, after which the cycle resets. This occurs due to fatiguing conduction at the AV node (often reversible). It is typically benign and associated with inferior MI, increased vagal tone, or drug toxicity (e.g. digoxin, beta-blockers).",
  },
];

export const difficultyLabel: Record<number, string> = {
  1: "Class I — Basic",
  2: "Class II — Intermediate",
  3: "Class III — Advanced",
};
