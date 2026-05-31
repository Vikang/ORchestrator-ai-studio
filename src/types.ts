export interface SurgicalLayer {
  id: string;
  name: string;
  depthRange: string; // e.g. "0.0 - 1.5 mm"
  density: string; // e.g. "Medium"
  color: string; // Tailwind color representation
  description: string;
}

export interface CriticalStructure {
  id: string;
  name: string;
  type: 'artery' | 'vein' | 'nerve' | 'organ' | 'bone';
  depth: number; // mm
  status: 'nominal' | 'alert' | 'critical';
  beating?: boolean;
  frequency?: number;
  importance: string;
  color: string;
}

export interface PathNode {
  id: string;
  x: number; // canvas units
  y: number; // canvas units
  depth: number; // target depth in mm
  status: 'pending' | 'completed' | 'failed' | 'warning';
  errorOffset: { x: number; y: number }; // tracking deviation in mm
}

export interface TelemetryDatapoint {
  time: number;
  ecg: number;
  respRate: number;
  trackingDeviation: number; // mm
  stabilizerCorrection: number; // percent adjustment
  actuatorStress: number; // system tension
}

export type VisionViewMode = 'visible' | 'infrared' | 'segmentation' | 'ultrasound';

export type SurgicalToolMode = 'inspect' | 'incision_plan' | 'incision_execute' | 'suturing' | 'laser_coagulate';

export interface PatientVitals {
  heartRate: number;
  respiratoryRate: number;
  bloodPressure: string;
  saturation: number;
  temperature: number; // °C
  motionJitter: number; // patient movement multiplier (0 to 3)
}

export interface SurgicalSession {
  id: string;
  patientName: string;
  procedureType: string;
  vitals: PatientVitals;
  toolMode: SurgicalToolMode;
  viewMode: VisionViewMode;
  activeLayerId: string;
  overrideActive: boolean;
  autoNavigateEnabled: boolean;
  stabilizationActive: boolean;
  suturesCount: number;
}
