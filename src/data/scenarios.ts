export interface ScenarioStructure {
  id: string;
  name: string;
  type: 'artery' | 'vein' | 'nerve' | 'organ' | 'bone';
  shape: 'line' | 'curve' | 'circle';
  coords: number[]; // x1, y1, x2, y2 or cx, cy, r
  depth: number; // mm
  importance: 'Surgical Zone' | 'Critical Bypass' | 'Do Not Engage';
  pulseMultiplier?: number;
}

export interface ClinicalScenario {
  id: string;
  name: string;
  procedureType: string;
  patientName: string;
  layers: {
    id: string;
    name: string;
    depthRange: string;
    density: string;
    color: string;
    description: string;
  }[];
  structures: ScenarioStructure[];
  vitals: {
    heartRate: number;
    respiratoryRate: number;
    bloodPressure: string;
    saturation: number;
    temperature: number;
  };
}

export const CLINICAL_SCENARIOS: ClinicalScenario[] = [
  {
    id: 'abdominal_wall',
    name: 'Abdominal Wall Fascia Resection',
    procedureType: 'Laparo-Exploratory Access',
    patientName: 'PATIENT: W-40293 (64F)',
    vitals: {
      heartRate: 72,
      respiratoryRate: 14,
      bloodPressure: '124/82',
      saturation: 99,
      temperature: 36.8,
    },
    layers: [
      { id: 'ep_ab', name: 'Epidermis', depthRange: '0.0 - 1.2 mm', density: 'Low', color: '#db8a74', description: 'Outer skin epithelium' },
      { id: 'de_ab', name: 'Dermis & Subcutaneous Fat', depthRange: '1.2 - 8.5 mm', density: 'Medium', color: '#ecc39a', description: 'Fatty adipose insulating tissue' },
      { id: 'fa_ab', name: 'Abdominal Fascia Layer', depthRange: '8.5 - 12.0 mm', density: 'High', color: '#f3e9dc', description: 'Fibrous connective support tissue' },
      { id: 'mu_ab', name: 'Rectus Abdominis Muscle', depthRange: '12.0 - 35.0 mm', density: 'Very High', color: '#b54b38', description: 'Deep contractile muscle bundles' }
    ],
    structures: [
      {
        id: 'epigastric_artery',
        name: 'Superficial Epigastric Artery',
        type: 'artery',
        shape: 'curve',
        coords: [80, 50, 200, 180, 120, 320], // x1, y1, cp_x, cp_y, x2, y2
        depth: 4.5,
        importance: 'Critical Bypass',
        pulseMultiplier: 1.2
      },
      {
        id: 'epigastric_vein',
        name: 'Superficial Epigastric Vein',
        type: 'vein',
        shape: 'curve',
        coords: [95, 50, 215, 180, 135, 320],
        depth: 4.2,
        importance: 'Surgical Zone',
      },
      {
        id: 'intercostal_nerve',
        name: 'Lateral Intercostal Nerve Bundle',
        type: 'nerve',
        shape: 'line',
        coords: [30, 280, 320, 210],
        depth: 9.0,
        importance: 'Do Not Engage',
      },
      {
        id: 'peritoneal_border',
        name: 'Peritoneal Membrane Margin',
        type: 'organ',
        shape: 'circle',
        coords: [280, 310, 80], // cx, cy, r
        depth: 22.0,
        importance: 'Do Not Engage',
      }
    ]
  },
  {
    id: 'femoral_exposure',
    name: 'Femoral Vascular Clearance',
    procedureType: 'Femoro-Popliteal Planning',
    patientName: 'PATIENT: M-88102 (52M)',
    vitals: {
      heartRate: 85,
      respiratoryRate: 16,
      bloodPressure: '138/90',
      saturation: 97,
      temperature: 37.1,
    },
    layers: [
      { id: 'ep_fe', name: 'Epidermis', depthRange: '0.0 - 1.5 mm', density: 'Low', color: '#cf816a', description: 'Dermal sheath outer barrier' },
      { id: 'de_fe', name: 'Femoral Subcutaneous Adipose', depthRange: '1.5 - 14.0 mm', density: 'Medium', color: '#e0b284', description: 'Dense fat layer' },
      { id: 'fa_fe', name: 'Fascia Lata (Leg Sheath)', depthRange: '14.0 - 18.0 mm', density: 'High', color: '#e8dfd3', description: 'Tough tensile deep thigh fascia' },
      { id: 'mu_fe', name: 'Sartorius Thigh Muscle', depthRange: '18.0 - 55.0 mm', density: 'Very High', color: '#973827', description: 'Vascularized femoral musculature' }
    ],
    structures: [
      {
        id: 'femoral_artery',
        name: 'Common Femoral Artery',
        type: 'artery',
        shape: 'curve',
        coords: [150, 30, 160, 200, 190, 370],
        depth: 16.5,
        importance: 'Critical Bypass',
        pulseMultiplier: 2.0
      },
      {
        id: 'femoral_vein',
        name: 'Common Femoral Vein',
        type: 'vein',
        shape: 'curve',
        coords: [175, 30, 185, 200, 215, 370],
        depth: 17.0,
        importance: 'Critical Bypass',
      },
      {
        id: 'femoral_nerve',
        name: 'Femoral Nerve Branch',
        type: 'nerve',
        shape: 'curve',
        coords: [120, 30, 130, 180, 150, 370],
        depth: 15.0,
        importance: 'Do Not Engage',
      },
      {
        id: 'femur_shaft',
        name: 'Anterolateral Femur Bone Shaft',
        type: 'bone',
        shape: 'circle',
        coords: [45, 120, 50],
        depth: 38.0,
        importance: 'Do Not Engage',
      }
    ]
  },
  {
    id: 'cortex_access',
    name: 'Cranial Cortex Microvascular Access',
    procedureType: 'Micro-Anastomosis Planning',
    patientName: 'PATIENT: W-55104 (39F)',
    vitals: {
      heartRate: 64,
      respiratoryRate: 12,
      bloodPressure: '115/75',
      saturation: 100,
      temperature: 36.5,
    },
    layers: [
      { id: 'sc_cx', name: 'Scalp & Epicranium', depthRange: '0.0 - 3.5 mm', density: 'Medium', color: '#d29685', description: 'Highly vascularized cutaneous scalp' },
      { id: 'ca_cx', name: 'Calvarium (Skull Bone)', depthRange: '3.5 - 11.0 mm', density: 'Hard Calcified', color: '#eae4d9', description: 'Protective cranial bone vault' },
      { id: 'du_cx', name: 'Dura Mater Membrane', depthRange: '11.0 - 12.5 mm', density: 'High', color: '#fcf8f2', description: 'Tough fibrous meningeal envelope' },
      { id: 'cx_cx', name: 'Cerebral Cortex (Grey Matter)', depthRange: '12.5 - 50.0 mm', density: 'Delicate Gel', color: '#e2bebf', description: 'Active gray matter sensory cortex' }
    ],
    structures: [
      {
        id: 'temporal_artery',
        name: 'Superficial Temporal Artery (Meningeal Branch)',
        type: 'artery',
        shape: 'curve',
        coords: [240, 40, 150, 190, 220, 340],
        depth: 11.5,
        importance: 'Surgical Zone',
        pulseMultiplier: 0.8
      },
      {
        id: 'sagittal_vein',
        name: 'Cortical Anastomotic Vein (Labbe)',
        type: 'vein',
        shape: 'line',
        coords: [40, 220, 310, 250],
        depth: 13.0,
        importance: 'Critical Bypass',
      },
      {
        id: 'trigeminal_branch',
        name: 'Trigeminal Sensory Nerve Branch',
        type: 'nerve',
        shape: 'curve',
        coords: [270, 40, 210, 200, 290, 340],
        depth: 12.0,
        importance: 'Do Not Engage',
      }
    ]
  }
];
