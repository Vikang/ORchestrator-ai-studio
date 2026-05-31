import React, { useState, useEffect, useRef } from 'react';
import { 
  User, 
  TrendingUp, 
  Activity, 
  Heart, 
  ShieldAlert, 
  FileText, 
  Brain, 
  PenTool, 
  Plus, 
  X, 
  RefreshCw, 
  Sliders, 
  Droplet, 
  Power,
  Shield,
  Clock,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  ExternalLink,
  Sparkles,
  Cpu,
  Layers
} from 'lucide-react';
import { ClinicalScenario } from '../data/scenarios';

interface PhysicianPortalProps {
  scenario: ClinicalScenario;
  onEmergencyPanic: (isEmergency: boolean) => void;
  isEmergencyActive: boolean;
}

interface TimelineEvent {
  id: string;
  time: string;
  type: 'info' | 'warning' | 'action' | 'success';
  text: string;
}

export const PhysicianPortal: React.FC<PhysicianPortalProps> = ({
  scenario,
  onEmergencyPanic,
  isEmergencyActive
}) => {
  // Anesthesia control state
  const [propofolRate, setPropofolRate] = useState<number>(85); // ml/hr
  const [sevofluraneVol, setSevofluraneVol] = useState<number>(1.8); // vol%
  const [oxygenRate, setOxygenRate] = useState<number>(4.0); // L/min
  const [bisIndex, setBisIndex] = useState<number>(50); // Brain activity (anesthesia depth tracking)
  const [bisStatus, setBisStatus] = useState<'nominal' | 'warning' | 'deep'>('nominal');

  // MRI Slices controls
  const [activeMriSlice, setActiveMriSlice] = useState<number>(42);
  const mriDescriptions: Record<number, string> = {
    40: "Target dermal boundaries clear. No aberrant superficial vasculature.",
    41: "Subcutaneous fat layer visualised. Vascular branches aligned with nominal atlas.",
    42: "Target fascia layer margins identifiable. Intercostal nerve root adjacent.",
    43: "Deep musculature border reached. Epigastric branch tracking parallel.",
    44: "Deep visceral membrane visible. Safe surgical zone bounded by 10mm radial clearance."
  };

  // Clinical Memo note taker state
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([
    { id: '1', time: '11:15', type: 'info', text: 'Pre-operative vital signs calibrated and locked.' },
    { id: '2', time: '11:20', type: 'success', text: 'Patient induced successfully. Target bispectral activity index locked.' },
    { id: '3', time: '11:28', type: 'info', text: 'Computer Vision camera frame telemetry synchronized.' }
  ]);
  const [customNote, setCustomNote] = useState<string>('');

  // Clinical alerts triggered by actions
  const [notification, setNotification] = useState<{ text: string; type: 'success' | 'warning' } | null>(null);

  // Dynamic simulation of BIS index (Anesthesia Depth) based on Propofol and Sevoflurane levels
  useEffect(() => {
    // Standard propofol around 70-100 and sevo 1.5-2.2 produces BIS ~ 45-55 (Nominal)
    // Less anesthetic -> higher BIS (approaching wakefulness > 60)
    // More anesthetic -> lower BIS (approaching deep burst suppression < 35)
    const noise = Math.sin(Date.now() * 0.001) * 1.5;
    const computedBis = Math.round(
      100 - (propofolRate * 0.4) - (sevofluraneVol * 15) + noise
    );
    
    const constrainedBis = Math.max(15, Math.min(99, computedBis));
    setBisIndex(constrainedBis);

    if (constrainedBis > 62) {
      setBisStatus('warning');
    } else if (constrainedBis < 32) {
      setBisStatus('deep');
    } else {
      setBisStatus('nominal');
    }
  }, [propofolRate, sevofluraneVol]);

  // Helper to add custom timeline events
  const addTimelineEvent = (text: string, type: 'info' | 'warning' | 'action' | 'success' = 'info') => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    setTimelineEvents(prev => [
      { id: Date.now().toString(), time: timeStr, type, text },
      ...prev
    ]);
  };

  // Quick preset clinical log triggers
  const handleQuickLog = (presetText: string) => {
    addTimelineEvent(presetText, 'action');
    triggerNotification(`Logged: "${presetText}"`, 'success');
  };

  const handleCustomNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customNote.trim()) return;
    addTimelineEvent(customNote, 'info');
    setCustomNote('');
    triggerNotification("Custom surgical memo logged.", "success");
  };

  const triggerNotification = (text: string, type: 'success' | 'warning') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 3000);
  };

  // Interactive surgical acts
  const triggerSalineWash = () => {
    addTimelineEvent("Flushed operative cavity with sterile saline wash.", 'action');
    triggerNotification("Saline cavity wash fully dispatched.", "success");
  };

  const triggerCoagulantSponge = () => {
    addTimelineEvent("Applied bio-absorbable hemostatic coagulant dressing.", 'success');
    triggerNotification("Coagulant dressing applied.", "success");
  };

  // Diagnostics & NVIDIA NV-Generate-CTMR Synthesis Pipeline State
  const [synthesisMode, setSynthesisMode] = useState<'CT' | 'MR'>('MR');
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [synthesisResolution, setSynthesisResolution] = useState<number>(512);
  const [epochNum, setEpochNum] = useState<number>(312);
  const [showContours, setShowContours] = useState<boolean>(true);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const diagCanvasRef = useRef<HTMLCanvasElement>(null);

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = diagCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);
    setHoverPos({ x, y });
  };

  const handleCanvasMouseLeave = () => {
    setHoverPos(null);
  };

  useEffect(() => {
    const canvas = diagCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrame: number;
    let scanPos = 0;
    let direction = 1;

    const render = () => {
      // Clear canvas with deep medical dark background
      ctx.fillStyle = '#060709';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw scanline noise pattern
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 1;
      for (let i = 0; i < canvas.height; i += 6) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
      }

      // Scanner alignment grid ring
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 55, 0, Math.PI * 2);
      ctx.arc(canvas.width / 2, canvas.height / 2, 85, 0, Math.PI * 2);
      ctx.stroke();

      // Crosshairs alignment
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0);
      ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const isCt = synthesisMode === 'CT';

      if (isSynthesizing) {
        // High frequency generative de-noising noise matrix
        ctx.fillStyle = 'rgba(16, 185, 129, 0.05)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Scattered random dots representing synthesis diffusion steps
        ctx.fillStyle = 'rgba(16, 185, 129, 0.3)';
        for (let i = 0; i < 20; i++) {
          const rx = Math.random() * canvas.width;
          const ry = Math.random() * canvas.height;
          const rSize = Math.random() * 2 + 1;
          ctx.beginPath();
          ctx.arc(rx, ry, rSize, 0, Math.PI * 2);
          ctx.fill();
        }

        // Active laser sweep animation
        scanPos += 3 * direction;
        if (scanPos >= canvas.height || scanPos <= 0) {
          direction *= -1;
        }

        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, scanPos);
        ctx.lineTo(canvas.width, scanPos);
        ctx.stroke();

        ctx.fillStyle = '#10b981';
        ctx.font = '9px monospace';
        ctx.fillText("NV-GEN-CTMR: SAMPLING DIFFUSION DPM-SOLVER 3G DE-NOISE...", 12, canvas.height - 24);
        ctx.fillText(`DE-NOISING STEPS: ${Math.round((scanPos / canvas.height) * 100)}% [EPOCH ${epochNum}]`, 12, canvas.height - 12);
      } else {
        const sliceOffset = (activeMriSlice - 42) * 5;

        // Custom High-Fidelity Rendering Based on Active Scenario
        if (scenario.id === 'abdominal_wall') {
          // --- Torso boundary (oval) ---
          ctx.beginPath();
          ctx.ellipse(cx, cy, 140 + sliceOffset / 2, 80 + sliceOffset / 4, 0, 0, Math.PI * 2);
          const torsoGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 160);
          torsoGrad.addColorStop(0, isCt ? '#161616' : '#090B0E');
          torsoGrad.addColorStop(0.55, isCt ? '#2d2d2d' : '#171110');
          torsoGrad.addColorStop(0.85, isCt ? '#8c8c8c' : '#733e33');
          torsoGrad.addColorStop(0.96, isCt ? '#bababa' : '#b35d49');
          torsoGrad.addColorStop(1, isCt ? '#090909' : '#030406');
          ctx.fillStyle = torsoGrad;
          ctx.fill();
          
          ctx.strokeStyle = isCt ? '#4a4a4a' : 'rgba(179, 93, 73, 0.7)';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Lumbar Spine & Vertebra Bone (bottom/posterior)
          const spineY = cy + 42 - sliceOffset / 4;
          ctx.save();
          ctx.translate(cx, spineY);
          
          ctx.beginPath();
          // Vertebra body
          ctx.ellipse(0, -9, 16, 11, 0, 0, Math.PI * 2);
          // Spinous process 
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 22);
          ctx.lineTo(-4, 25);
          ctx.lineTo(0, 29);
          ctx.lineTo(4, 25);
          ctx.lineTo(0, 22);
          // Left transverse process
          ctx.moveTo(-10, 0);
          ctx.quadraticCurveTo(-20, -2, -24, 4);
          ctx.lineTo(-12, 5);
          // Right transverse process
          ctx.moveTo(10, 0);
          ctx.quadraticCurveTo(20, -2, 24, 4);
          ctx.lineTo(12, 5);
          ctx.closePath();
          
          ctx.fillStyle = isCt ? 'rgba(255,255,255,0.92)' : '#07090b'; 
          ctx.fill();
          ctx.strokeStyle = isCt ? '#9e9e9e' : '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Spinal Canal
          ctx.beginPath();
          ctx.arc(0, 4, 3.5, 0, Math.PI*2);
          ctx.fillStyle = isCt ? '#0d0d0d' : '#ffffff'; 
          ctx.fill();
          ctx.restore();

          // Abdominal Cavity & Organ Silhouettes
          ctx.beginPath();
          ctx.ellipse(cx, cy - 12, 100 + sliceOffset / 2, 48 + sliceOffset / 4, 0, 0, Math.PI * 2);
          ctx.fillStyle = isCt ? '#242424' : '#11141a';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.stroke();
          
          // Bowel Loops Shading
          ctx.fillStyle = isCt ? '#1a1a1a' : '#1c0e0c';
          ctx.strokeStyle = isCt ? '#343434' : '#3d1814';
          ctx.lineWidth = 0.8;
          const bowelPositions = [
            [-30, -12, 13], [0, -16, 15], [30, -12, 12],
            [-45, 8, 11], [45, 8, 11], [0, 8, 16],
            [-18, 4, 10], [18, 4, 10]
          ];
          bowelPositions.forEach(([bx, by, r]) => {
            ctx.beginPath();
            ctx.arc(cx + bx, cy - 12 + by, r, 0, Math.PI*2);
            ctx.fill();
            ctx.stroke();
          });

          // Rectus Abdominis Muscles (Anterior Front wall)
          const muscleY = cy - 56 - sliceOffset / 3;
          ctx.fillStyle = isCt ? '#303030' : '#591a10';
          ctx.strokeStyle = isCt ? '#444444' : '#b02d1b';
          ctx.lineWidth = 1;
          // Left muscle band
          ctx.beginPath();
          ctx.ellipse(cx - 25, muscleY, 20, 8, 0.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Right muscle band
          ctx.beginPath();
          ctx.ellipse(cx + 25, muscleY, 20, 8, -0.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Vessels in abdominal cavity wall
          // Artery (Red)
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(cx - 18, muscleY + 2, 3.5, 0, Math.PI*2);
          ctx.fill();
          // Vein (Blue)
          ctx.fillStyle = '#3b82f6';
          ctx.beginPath();
          ctx.arc(cx - 11, muscleY + 1, 4, 0, Math.PI*2);
          ctx.fill();

          // Contralateral epigastric pair
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(cx + 18, muscleY + 2, 3.5, 0, Math.PI*2);
          ctx.fill();
          ctx.fillStyle = '#3b82f6';
          ctx.beginPath();
          ctx.arc(cx + 11, muscleY + 1, 4, 0, Math.PI*2);
          ctx.fill();

          // Target Conditioning Neon Contours overlay
          if (showContours) {
            ctx.strokeStyle = '#f43f5e'; 
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 4]);
            
            // Torso outline mask
            ctx.beginPath();
            ctx.ellipse(cx, cy, 140 + sliceOffset / 2, 80 + sliceOffset / 4, 0, 0, Math.PI * 2);
            ctx.stroke();
            
            // Rectus wall mask
            ctx.beginPath();
            ctx.ellipse(cx - 25, muscleY, 20, 8, 0.05, 0, Math.PI * 2);
            ctx.ellipse(cx + 25, muscleY, 20, 8, -0.05, 0, Math.PI * 2);
            ctx.stroke();

            // Spine mask
            ctx.beginPath();
            ctx.arc(cx, spineY - 5, 16, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            
            ctx.fillStyle = '#f43f5e';
            ctx.font = 'bold 7px monospace';
            ctx.fillText("MASK_TI_RECTUS", cx - 36, muscleY - 12);
            ctx.fillText("MASK_BO_SPINE_L4", cx - 35, spineY - 18);
          }
        } 
        else if (scenario.id === 'femoral_exposure') {
          // --- Leg / Thigh Cross Section ---
          ctx.beginPath();
          ctx.ellipse(cx, cy, 115 + sliceOffset / 3, 85 + sliceOffset / 3, 0, 0, Math.PI * 2);
          const legGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 125);
          legGrad.addColorStop(0, isCt ? '#181818' : '#0a0d10');
          legGrad.addColorStop(0.5, isCt ? '#343434' : '#17110f');
          legGrad.addColorStop(0.85, isCt ? '#737373' : '#803227');
          legGrad.addColorStop(0.95, isCt ? '#9e9e9e' : '#b57969');
          legGrad.addColorStop(1, isCt ? '#0d0d0d' : '#040507');
          ctx.fillStyle = legGrad;
          ctx.fill();
          
          ctx.strokeStyle = isCt ? '#444444' : 'rgba(168, 77, 62, 0.65)';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Femur Bone shaft (center-left)
          const femurX = cx - 30 - sliceOffset / 5;
          const femurY = cy + 5;
          ctx.save();
          ctx.translate(femurX, femurY);
          
          ctx.beginPath();
          ctx.arc(0, 0, 21, 0, Math.PI*2);
          ctx.fillStyle = isCt ? '#ffffff' : '#06080a'; // CT solid white, MRI black cortical shell
          ctx.fill();
          ctx.strokeStyle = isCt ? '#949494' : '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Fatty Inner Bone marrow core
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI*2);
          ctx.fillStyle = isCt ? '#404040' : '#dfdfdf'; // Bright in T2 MRI
          ctx.fill();
          ctx.restore();

          // Fascial compartmental lines separating muscles
          ctx.strokeStyle = isCt ? '#2c2c2c' : '#210e0c';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx - 30, cy - 75);
          ctx.lineTo(cx - 30, cy - 15);
          ctx.moveTo(cx - 30, cy + 25);
          ctx.lineTo(cx - 20, cy + 80);
          ctx.moveTo(cx + 80, cy);
          ctx.lineTo(cx - 10, cy + 5);
          ctx.stroke();

          // Sartorius Muscle compartment
          const sartoriusX = cx + 15 + sliceOffset / 4;
          const sartoriusY = cy - 35;
          ctx.beginPath();
          ctx.ellipse(sartoriusX, sartoriusY, 24, 11, Math.PI / 6, 0, Math.PI * 2);
          ctx.fillStyle = isCt ? '#3c3c3c' : '#451a14';
          ctx.fill();
          ctx.strokeStyle = isCt ? '#4f4f4f' : '#802c1e';
          ctx.stroke();

          // Femoral vascular bundle 
          const bundleX = cx + 18 + sliceOffset / 4;
          const bundleY = cy - 8;
          
          // Femoral Artery Red
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(bundleX - 3, bundleY, 6, 0, Math.PI*2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 0.5;
          ctx.stroke();

          // Femoral Vein Blue
          ctx.fillStyle = '#1d4ed8';
          ctx.beginPath();
          ctx.ellipse(bundleX + 7, bundleY + 2, 8, 5.5, Math.PI / 12, 0, Math.PI*2);
          ctx.fill();

          // Femoral Nerve Yellow
          ctx.fillStyle = '#ca8a04';
          ctx.beginPath();
          ctx.arc(bundleX - 12, bundleY - 5, 2.5, 0, Math.PI*2);
          ctx.fill();

          // Contours overlays
          if (showContours) {
            ctx.strokeStyle = '#f43f5e'; 
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 4]);

            // Femur bone cortex mask
            ctx.beginPath();
            ctx.arc(femurX, femurY, 21, 0, Math.PI*2);
            ctx.stroke();

            // Sartorius muscle mask
            ctx.beginPath();
            ctx.ellipse(sartoriusX, sartoriusY, 24, 11, Math.PI / 6, 0, Math.PI * 2);
            ctx.stroke();

            // Artery mask
            ctx.beginPath();
            ctx.arc(bundleX - 3, bundleY, 6, 0, Math.PI*2);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.fillStyle = '#f43f5e';
            ctx.font = 'bold 7px monospace';
            ctx.fillText("MASK_BO_FEMUR_R", femurX - 31, femurY - 26);
            ctx.fillText("MASK_TI_SARTORIUS", sartoriusX - 34, sartoriusY - 14);
          }
        } 
        else if (scenario.id === 'cortex_access') {
          // --- Cranial Axial Head Cross Section ---
          ctx.beginPath();
          ctx.ellipse(cx, cy, 105 + sliceOffset / 4, 85 + sliceOffset / 4, 0, 0, Math.PI * 2);
          const brainGrad = ctx.createRadialGradient(cx, cy, 15, cx, cy, 105);
          brainGrad.addColorStop(0, isCt ? '#242424' : '#0c0e12');
          brainGrad.addColorStop(0.65, isCt ? '#3a3a3a' : '#221619');
          brainGrad.addColorStop(0.85, isCt ? '#dfdfdf' : '#101318');
          brainGrad.addColorStop(0.95, isCt ? '#ffffff' : '#090b0e');
          brainGrad.addColorStop(1, isCt ? '#121212' : '#050608');
          ctx.fillStyle = brainGrad;
          ctx.fill();

          // Hard white/dark calvarium skull bone
          ctx.beginPath();
          ctx.ellipse(cx, cy, 98 + sliceOffset / 4, 78 + sliceOffset / 4, 0, 0, Math.PI * 2);
          ctx.strokeStyle = isCt ? '#ffffff' : '#050709'; 
          ctx.lineWidth = isCt ? 6 : 7;
          ctx.stroke();

          // Brain hemispheres fissure partition
          ctx.strokeStyle = isCt ? '#1e1e1e' : '#140f11';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 75);
          ctx.lineTo(cx, cy + 75);
          ctx.stroke();

          // Ventricles containing CSF (White in T2 MRI, black in CT)
          const ventY = cy - 4 - sliceOffset / 5;
          ctx.fillStyle = isCt ? '#0b0b0b' : '#ffffff'; 
          if (!isCt) {
            ctx.shadowBlur = 8;
            ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
          }
          
          // Left Ventricle wing
          ctx.beginPath();
          ctx.moveTo(cx - 1, ventY);
          ctx.bezierCurveTo(cx - 18, ventY - 12, cx - 16, ventY + 10, cx - 2, ventY + 15);
          ctx.bezierCurveTo(cx - 5, ventY + 4, cx - 7, ventY - 4, cx - 1, ventY);
          ctx.fill();

          // Right Ventricle wing
          ctx.beginPath();
          ctx.moveTo(cx + 1, ventY);
          ctx.bezierCurveTo(cx + 18, ventY - 12, cx + 16, ventY + 10, cx + 2, ventY + 15);
          ctx.bezierCurveTo(cx + 6, ventY + 4, cx + 8, ventY - 4, cx + 1, ventY);
          ctx.fill();
          
          ctx.shadowBlur = 0;

          // Brain convolutive gyri drawings
          ctx.strokeStyle = isCt ? '#303030' : 'rgba(244, 143, 177, 0.4)'; 
          ctx.lineWidth = 1;
          
          const drawGyriShape = (lx: number, ly: number, size: number) => {
            ctx.beginPath();
            for (let angle = 0; angle < Math.PI * 2; angle += 0.16) {
              const wave = Math.sin(angle * 10) * 4.5;
              const curR = size + wave;
              const gx = lx + Math.cos(angle) * curR;
              const gy = ly + Math.sin(angle) * curR;
              if (angle === 0) ctx.moveTo(gx, gy);
              else ctx.lineTo(gx, gy);
            }
            ctx.closePath();
            ctx.fillStyle = isCt ? '#2a2a2a' : '#231618';
            ctx.fill();
            ctx.stroke();
          };

          drawGyriShape(cx - 35, cy, 38);
          drawGyriShape(cx + 35, cy, 38);

          // Cortical Vessels
          ctx.fillStyle = '#ef4444'; 
          ctx.beginPath();
          ctx.arc(cx - 8, cy - 35, 2.5, 0, Math.PI*2);
          ctx.arc(cx + 8, cy - 35, 2.5, 0, Math.PI*2);
          ctx.fill();

          ctx.fillStyle = '#2563eb'; 
          ctx.beginPath();
          ctx.arc(cx, cy - 73, 4, 0, Math.PI*2);
          ctx.fill();

          // Contours target-conditioning overlays
          if (showContours) {
            ctx.strokeStyle = '#f43f5e'; 
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 4]);

            // Skull inner border mask
            ctx.beginPath();
            ctx.ellipse(cx, cy, 92 + sliceOffset / 4, 72 + sliceOffset / 4, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Ventricle outline masks
            ctx.beginPath();
            ctx.arc(cx - 10, ventY, 11, 0, Math.PI*2);
            ctx.arc(cx + 10, ventY, 11, 0, Math.PI*2);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.fillStyle = '#f43f5e';
            ctx.font = 'bold 7px monospace';
            ctx.fillText("MASK_BO_SKULL_INT", cx - 40, cy - 58);
            ctx.fillText("MASK_FL_VENTRICLES", cx - 38, ventY - 15);
          }
        }

        // Descriptive texts
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.font = '7px monospace';
        ctx.fillText(`SYNTHESIS OUT: ${synthesisMode} ${synthesisResolution}px`, 10, 15);
        ctx.fillText(`EPOCH: ${epochNum} | STABLE`, 10, 24);
        ctx.fillText(`SCALE: ${(1.15 + (activeMriSlice - 40) * 0.04).toFixed(3)}x`, 10, 33);

        // Draw interactive crosshair if hovered over scan
        if (hoverPos) {
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 0.5;
          ctx.setLineDash([2, 3]);
          
          // horizontal crosshair
          ctx.beginPath();
          ctx.moveTo(0, hoverPos.y);
          ctx.lineTo(canvas.width, hoverPos.y);
          ctx.stroke();

          // vertical crosshair
          ctx.beginPath();
          ctx.moveTo(hoverPos.x, 0);
          ctx.lineTo(hoverPos.x, canvas.height);
          ctx.stroke();
          
          ctx.setLineDash([]);

          // Tracking coordinate tooltip
          const labelX = hoverPos.x + 10 > canvas.width - 95 ? hoverPos.x - 95 : hoverPos.x + 10;
          const labelY = hoverPos.y + 10 > canvas.height - 25 ? hoverPos.y - 25 : hoverPos.y + 10;
          
          ctx.fillStyle = 'rgba(6, 7, 9, 0.88)';
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(labelX, labelY, 85, 20, 3);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = '7px monospace';
          ctx.fillText(`X:${hoverPos.x} Y:${hoverPos.y}`, labelX + 4, labelY + 7);
          
          let subtext = '';
          if (isCt) {
            // Hounsfield Unit based on coordinates proximity
            const distToBone = Math.sqrt((hoverPos.x - cx) ** 2 + (hoverPos.y - (cy + 40)) ** 2);
            if (distToBone < 22) {
              subtext = `VAL: +980 HU (Bone)`;
            } else if (hoverPos.y > cy + 25) {
              subtext = `VAL: -120 HU (Fat)`;
            } else {
              subtext = `VAL: +45 HU (Muscle)`;
            }
          } else {
            // T2-weighted MRI signal intensity
            const distToWater = Math.sqrt((hoverPos.x - cx) ** 2 + (hoverPos.y - (cy - 10)) ** 2);
            if (distToWater < 25) {
              subtext = `T2W: 940 (High CSF)`;
            } else {
              subtext = `T2W: 340 (Myocyte)`;
            }
          }
          ctx.fillStyle = '#10b981';
          ctx.fillText(subtext, labelX + 4, labelY + 16);
        }
      }

      animFrame = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animFrame);
    };
  }, [activeMriSlice, synthesisMode, isSynthesizing, synthesisResolution, epochNum, showContours, scenario, hoverPos]);

  const handleTriggerSynthesis = () => {
    setIsSynthesizing(true);
    addTimelineEvent(`Invoked Gen-CTMR model synthesis execution on slice ${activeMriSlice}.05.`, 'action');
    setTimeout(() => {
      setIsSynthesizing(false);
      triggerNotification(`NV-Generate-CTMR model synthesis complete.`, 'success');
      addTimelineEvent(`High-fidelity 3D ${synthesisMode} reconstruction rendered successfully from contours.`, 'success');
    }, 1800);
  };

  return (
    <div className="flex flex-col gap-5 h-full">
      {/* Interactive Anesthesia and Diagnostic Banner */}
      {isEmergencyActive && (
        <div className="bg-rose-950/90 border-2 border-rose-600 rounded-xl p-4 flex items-center justify-between gap-4 animate-pulse shadow-2xl relative z-10">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-8 h-8 text-rose-500 shrink-0 animate-ping" />
            <div>
              <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider">
                !!! EMERGENCY OVERRIDE ENGAGED !!!
              </h3>
              <p className="text-[11px] font-mono text-rose-300 mt-1 leading-normal">
                Physician intervention activated. Robotic system gantry locked. Manual laparoscopy backup is standby. All AI autonomy halted.
              </p>
            </div>
          </div>
          <button 
            id="p_reset_emergency_btn"
            onClick={() => {
              onEmergencyPanic(false);
              addTimelineEvent("Emergency system restart and release executed.", 'info');
            }}
            className="px-4 py-2 bg-[#1F2937] hover:bg-[#2D3748] border border-[#374151] rounded-lg text-white font-mono text-xs cursor-pointer font-bold transition shadow-md whitespace-nowrap uppercase"
          >
            Clear Alert
          </button>
        </div>
      )}

      {/* Floating Action Event Notifications */}
      {notification && (
        <div className={`fixed bottom-16 right-5 z-40 px-4 py-2.5 rounded-lg font-mono text-xs shadow-2xl flex items-center gap-2 border animate-slide-up ${
          notification.type === 'success' 
            ? 'bg-[#0D0F12] border-emerald-500 text-emerald-400' 
            : 'bg-[#0D0F12] border-amber-500 text-amber-400'
        }`}>
          <div className={`w-1.5 h-1.5 rounded-full ${notification.type === 'success' ? 'bg-emerald-500' : 'bg-amber-500'} animate-pulse`} />
          <span>{notification.text}</span>
        </div>
      )}

      {/* Dual Column Physician Hub */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        
        {/* Left Section (EMR & Automated Support): 7 Grids */}
        <div className="md:col-span-7 flex flex-col gap-4">
          
          {/* Section A: Patient EMR Chart card */}
          <div className="bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 flex flex-col gap-3 shadow-md">
            <div className="flex items-center justify-between border-b border-[#1F2937] pb-2.5">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                  Patient Electronic Health Folder
                </h3>
              </div>
              <span className="text-[9px] font-mono text-gray-500">MRN: #993-4902A</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0A0B0D] p-3 rounded-lg border border-[#1F2937]/75 font-mono text-[11px] leading-relaxed">
              <div className="flex flex-col">
                <span className="text-gray-500 text-[9px] uppercase">Identity</span>
                <strong className="text-white">W.S. Reynolds</strong>
              </div>
              <div className="flex flex-col">
                <span className="text-gray-500 text-[9px] uppercase">Age / Sex</span>
                <strong className="text-white">64Y / Female</strong>
              </div>
              <div className="flex flex-col">
                <span className="text-gray-500 text-[9px] uppercase">Blood Group</span>
                <strong className="text-white">A-Positive (Rh-)</strong>
              </div>
              <div className="flex flex-col">
                <span className="text-gray-500 text-[9px] uppercase">Allergies</span>
                <strong className="text-rose-450 font-bold">Penicillin G</strong>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 font-mono text-[11px]">
              <div className="flex items-start gap-1">
                <span className="text-gray-500 min-w-[120px] uppercase">Pre-Op Diagnosis:</span>
                <span className="text-gray-300">Resection requirement of deep cellular structures. Lateral boundaries targeted.</span>
              </div>
              <div className="flex items-start gap-1">
                <span className="text-gray-500 min-w-[120px] uppercase">Procedural Intent:</span>
                <span className="text-gray-300">Robotic assist with AI real-time CV trajectory routing. Minimize traumatic bleeders.</span>
              </div>
            </div>
          </div>

          {/* Section B: Interactive Anesthesia Controller card */}
          <div className="bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 flex flex-col gap-4 shadow-md">
            <div className="flex items-center justify-between border-b border-[#1F2937] pb-2.5">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                  Anesthetic Induction &amp; Neuromonitoring Desk
                </h3>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-gray-500">
                <span>BIS MONITORING:</span>
                <strong className={
                  bisStatus === 'nominal' ? 'text-emerald-400' :
                  bisStatus === 'warning' ? 'text-amber-500 animate-pulse' : 'text-cyan-400 font-bold'
                }>
                  {bisStatus === 'nominal' ? 'NOMINAL' :
                   bisStatus === 'warning' ? 'LIGHT WEIGHT WARNING!' : 'DEEP SEDATION'}
                </strong>
              </div>
            </div>

            {/* BIS Brain depth index viewer */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              
              {/* Giant Readout */}
              <div className="sm:col-span-4 bg-[#0A0B0D] border border-[#1F2937] rounded-xl p-4 flex flex-col items-center justify-center text-center shadow-inner h-24">
                <span className="text-[9px] font-mono text-gray-500 tracking-wider uppercase">Bispectral Index</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className={`text-4xl font-mono font-black ${
                    bisStatus === 'warning' ? 'text-amber-500 animate-pulse' :
                    bisStatus === 'deep' ? 'text-cyan-400' : 'text-emerald-400'
                  }`}>
                    {bisIndex}
                  </span>
                  <span className="text-[10px] text-gray-400 font-sans">/ 100</span>
                </div>
                <span className="text-[8px] font-mono text-gray-500 mt-1 uppercase">Target: 40 - 60</span>
              </div>

              {/* Status Explanation */}
              <div className="sm:col-span-8 text-[11px] font-mono text-gray-400 leading-relaxed flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-white font-bold text-xs">
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  Neurological Suppression Feed
                </div>
                {bisStatus === 'nominal' && (
                  <p>
                    Patient cerebral cortex activity is optimal. Deep surgical anesthesia achieved. All autonomic response vectors stabilized inside targeted safe margins.
                  </p>
                )}
                {bisStatus === 'warning' && (
                  <p className="text-amber-400">
                    * WARNING: BIS above 60 suggests emergence risk. The patient may show high autonomic responses. Increase Propofol rate immediately to ensure sedation.
                  </p>
                )}
                {bisStatus === 'deep' && (
                  <p className="text-cyan-400">
                    * ALERT: BIS below 35 indicates deep burst suppression. Brain metabolic activity extremely depressed. Consider tapering Propofol rate immediately.
                  </p>
                )}
              </div>
            </div>

            {/* Sliders Area */}
            <div className="grid grid-cols-1 font-mono text-xs gap-4 border-t border-[#1F2937]/70 pt-3">
              
              {/* Slider 1: Propofol Rate */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-gray-450 flex items-center gap-1.5 text-gray-400">
                    <Droplet className="w-3.5 h-3.5 text-emerald-400" />
                    Propofol IV Infusion Rate
                  </span>
                  <span className="text-emerald-400 font-bold">{propofolRate} ml/hr</span>
                </div>
                <input 
                  id="p_propofol_slider"
                  type="range"
                  min="20"
                  max="150"
                  step="5"
                  value={propofolRate}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setPropofolRate(val);
                    if (val % 20 === 0) {
                      addTimelineEvent(`Adjusted IV Propofol rate to ${val} ml/hr.`, 'info');
                    }
                  }}
                  className="w-full h-1 bg-[#1F2937] rounded appearance-none cursor-ew-resize accent-emerald-500"
                />
                <div className="flex justify-between text-[9px] text-gray-500">
                  <span>20 ml/hr (Taper)</span>
                  <span>100 ml/hr (Nominal Case)</span>
                  <span>150 ml/hr (Maximum Load)</span>
                </div>
              </div>

              {/* Slider 2: Sevoflurane gas level */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-gray-450 flex items-center gap-1.5 text-gray-400">
                    <Brain className="w-3.5 h-3.5 text-blue-400" />
                    Sevoflurane Inhalation Agent
                  </span>
                  <span className="text-blue-400 font-bold">{sevofluraneVol.toFixed(1)} vol%</span>
                </div>
                <input 
                  id="p_sevoflurane_slider"
                  type="range"
                  min="0.5"
                  max="4.0"
                  step="0.1"
                  value={sevofluraneVol}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setSevofluraneVol(val);
                  }}
                  className="w-full h-1 bg-[#1F2937] rounded appearance-none cursor-ew-resize accent-blue-500"
                />
                <div className="flex justify-between text-[9px] text-gray-400 font-mono text-gray-500">
                  <span>0.5% (Taper out)</span>
                  <span>2.0% (Maintenance case)</span>
                  <span>4.0% (High suppression)</span>
                </div>
              </div>

              {/* Slider 3: Oxygen flow rate */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-gray-450 flex items-center gap-1.5 text-gray-400 font-mono">
                    <Activity className="w-3.5 h-3.5 text-cyan-400" />
                    Oxygen Gas Flow Delivery
                  </span>
                  <span className="text-cyan-400 font-bold">{oxygenRate.toFixed(1)} L/min</span>
                </div>
                <input 
                  id="p_oxygen_slider"
                  type="range"
                  min="1.0"
                  max="10.0"
                  step="0.5"
                  value={oxygenRate}
                  onChange={(e) => setOxygenRate(parseFloat(e.target.value))}
                  className="w-full h-1 bg-[#1F2937] rounded appearance-none cursor-ew-resize accent-cyan-500"
                />
              </div>

            </div>
          </div>

          {/* Section C: Live Diagnostics vs Comparison Scans card */}
          <div className="bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 flex flex-col gap-3 shadow-md">
            <div className="flex flex-col gap-1.5 border-b border-[#1F2937] pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                    NV-Generate-CTMR Synthesis Viewport
                  </h3>
                </div>
                <span className="text-[9px] font-mono text-emerald-400 bg-emerald-950/40 border border-emerald-900/40 px-2 py-0.5 rounded">
                  MODEL RUNTIME ACTIVE
                </span>
              </div>
              
              {/* GitHub Link info banner */}
              <div className="flex items-center justify-between text-[10px] bg-slate-950/90 border border-slate-800/80 rounded-lg px-2.5 py-2 mt-1">
                <div className="flex items-center gap-1.5 text-gray-400 font-mono">
                  <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>Pipeline: <strong>NVIDIA-Medtech/NV-Generate-CTMR</strong></span>
                </div>
                <a 
                  id="nv-github-link"
                  href="https://github.com/NVIDIA-Medtech/NV-Generate-CTMR"
                  target="_blank"
                  rel="noopener noreferrer"
                  referrerPolicy="no-referrer"
                  className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-mono font-bold transition whitespace-nowrap bg-emerald-950/20 hover:bg-emerald-950/50 border border-emerald-900/60 rounded px-1.5 py-0.5"
                >
                  <span>Build Source</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
              
              {/* Slice selector & synthesis config */}
              <div className="sm:col-span-4 flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Target Scan Depth Slice</label>
                  <div className="grid grid-cols-5 sm:grid-cols-1 gap-1">
                    {[40, 41, 42, 43, 44].map((slice) => (
                      <button
                        key={slice}
                        id={`p_slice_${slice}`}
                        onClick={() => setActiveMriSlice(slice)}
                        className={`px-2 py-1.5 rounded font-mono text-[10px] border cursor-pointer transition text-center whitespace-nowrap ${
                          activeMriSlice === slice 
                            ? 'bg-[#0A0B0D] border-emerald-500 text-white font-bold shadow' 
                            : 'bg-[#0A0B0D]/40 border-[#1F2937] text-gray-400 hover:text-gray-200 hover:bg-[#111317]'
                        }`}
                      >
                        Slice {slice}.05
                      </button>
                    ))}
                  </div>
                </div>

                {/* Interactive Modality Toggle */}
                <div className="flex flex-col gap-1 px-1">
                  <span className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Target Modality</span>
                  <div className="grid grid-cols-2 gap-1.5 bg-[#0A0B0D] p-1 rounded-lg border border-[#1F2937]">
                    <button
                      id="p_modality_ct_btn"
                      type="button"
                      onClick={() => setSynthesisMode('CT')}
                      className={`py-1 rounded font-mono text-[9px] font-bold cursor-pointer transition text-center select-none ${
                        synthesisMode === 'CT'
                          ? 'bg-amber-650/25 text-amber-400 border border-amber-600/55'
                          : 'text-gray-500 hover:text-gray-300 hover:bg-[#111317]'
                      }`}
                    >
                      MIP (CT)
                    </button>
                    <button
                      id="p_modality_mr_btn"
                      type="button"
                      onClick={() => setSynthesisMode('MR')}
                      className={`py-1 rounded font-mono text-[9px] font-bold cursor-pointer transition text-center select-none ${
                        synthesisMode === 'MR'
                          ? 'bg-sky-650/25 text-sky-400 border border-sky-600/55'
                          : 'text-gray-500 hover:text-gray-300 hover:bg-[#111317]'
                      }`}
                    >
                      T2 (MRI)
                    </button>
                  </div>
                </div>

                {/* Conditioning toggles */}
                <div className="flex flex-col gap-1.5 px-1 font-mono text-[10px]">
                  <span className="text-[9px] text-gray-500 uppercase tracking-wider">Conditioning Controls</span>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400">Target Contours</span>
                    <button
                      id="p_contours_toggle_btn"
                      onClick={() => setShowContours(prev => !prev)}
                      className={`px-1.5 py-0.5 rounded cursor-pointer transition font-bold ${
                        showContours ? 'bg-rose-950/40 text-rose-450 border border-rose-900/60' : 'bg-transparent text-gray-600 hover:text-gray-400 border border-[#1F2937]'
                      }`}
                    >
                      {showContours ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* Trigger Synthesis Action */}
                <button
                  id="p_trigger_synth_btn"
                  onClick={handleTriggerSynthesis}
                  disabled={isSynthesizing}
                  className="w-full mt-1.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[10px] font-bold cursor-pointer transition flex items-center justify-center gap-1.5 shadow-md uppercase disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {isSynthesizing ? 'Sampling...' : 'Synthesize 3D Slice'}
                </button>
              </div>

              {/* Graphical representation & Description */}
              <div className="sm:col-span-8 flex flex-col gap-2.5 bg-[#0A0B0D] border border-[#1F2937] p-3 rounded-lg">
                <div className="relative aspect-video rounded border border-[#1F2937]/70 bg-black flex items-center justify-center overflow-hidden">
                  
                  {/* HTML5 Canvas representing NVIDIA NV-Generate-CTMR model output */}
                  <canvas 
                    ref={diagCanvasRef} 
                    width={400} 
                    height={220}
                    onMouseMove={handleCanvasMouseMove}
                    onMouseLeave={handleCanvasMouseLeave}
                    className="w-full h-full max-h-[160px] cursor-crosshair rounded block"
                  />

                  {/* Highlighting selected slice indicator */}
                  <div className="absolute z-10 w-[4px] right-2 top-2 bottom-2 rounded-full bg-[#1F2937]/80 border border-[#1F2937]/50 flex flex-col justify-between items-center py-1.5 px-[1px]">
                    <span className={`w-1 h-1 rounded-full ${activeMriSlice === 40 ? 'bg-emerald-400 scale-125' : 'bg-gray-700'}`} />
                    <span className={`w-1 h-1 rounded-full ${activeMriSlice === 41 ? 'bg-emerald-400 scale-125' : 'bg-gray-700'}`} />
                    <span className={`w-1 h-1 rounded-full ${activeMriSlice === 42 ? 'bg-emerald-400 scale-125' : 'bg-gray-700'}`} />
                    <span className={`w-1 h-1 rounded-full ${activeMriSlice === 43 ? 'bg-emerald-400 scale-125' : 'bg-gray-700'}`} />
                    <span className={`w-1 h-1 rounded-full ${activeMriSlice === 44 ? 'bg-emerald-400 scale-125' : 'bg-gray-700'}`} />
                  </div>
                </div>

                <div className="flex flex-col gap-1 font-mono text-[10px] leading-relaxed">
                  <span className="text-[9px] text-gray-500 uppercase tracking-widest">Synthetic Anatomy correlation:</span>
                  <p className="text-gray-300">
                    {mriDescriptions[activeMriSlice]} Styled via target-conditioning masks.
                  </p>
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* Right Section (Emergency, Auxiliary and Timeline Memo): 5 Grids */}
        <div className="md:col-span-5 flex flex-col gap-4">
          
          {/* Section D: Emergency Operations Override Panel */}
          <div className="bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 flex flex-col gap-4 shadow-md">
            <div className="flex items-center gap-2 border-b border-[#1F2937] pb-2.5">
              <Shield className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                Clinical Override Deck
              </h3>
            </div>

            <div className="flex flex-col gap-3 font-mono text-xs">
              
              {/* Giant Abort sequence panic button */}
              <button
                id="p_emergency_abort_btn"
                onClick={() => {
                  const state = !isEmergencyActive;
                  onEmergencyPanic(state);
                  if (state) {
                    addTimelineEvent("!!! CRITICAL: CLINICAL EMERGENCY ABORT ACTIVATED BY PHYSICIAN ON PORTAL !!!", 'warning');
                  }
                }}
                className={`w-full p-4.5 rounded-xl border-2 font-mono flex items-center justify-center gap-3 font-black text-xs tracking-widest cursor-pointer transition shadow-2xl uppercase ${
                  isEmergencyActive 
                    ? 'bg-rose-900/40 border-rose-500 text-rose-300 animate-pulse' 
                    : 'bg-rose-950/20 border-rose-900 hover:bg-rose-900 hover:border-rose-700 text-rose-400 hover:text-white'
                }`}
              >
                <Power className={`w-5 h-5 ${isEmergencyActive ? 'animate-spin' : ''}`} />
                {isEmergencyActive ? 'RELEASE ROBOTIC GANTREE LOCK' : 'EMERGENCY ROBOT ARREST (ABORT SEQUENCE)'}
              </button>

              <p className="text-[9px] text-gray-500 uppercase leading-normal text-center bg-[#0A0B0D] p-2 rounded border border-[#1F2937]">
                * ABORT SEQUENCE STOPS ALL AUTOMATED INCIZION VECTORS IMMEDIATELY AND RELIES SECURITY BACK TO HUMAN SURGEON.
              </p>

              {/* Grid of quick adjuvant actions */}
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  id="p_saline_wash_btn"
                  onClick={triggerSalineWash}
                  className="px-3 py-2 bg-[#1F2937] hover:bg-[#2D3748] border border-[#374151] hover:border-gray-500 rounded-lg text-white font-mono text-[10px] font-bold cursor-pointer transition flex items-center justify-center gap-1.5 shadow"
                >
                  <Droplet className="w-3.5 h-3.5 text-cyan-400" />
                  Saline wash
                </button>
                <button
                  id="p_coagulant_sponge_btn"
                  onClick={triggerCoagulantSponge}
                  className="px-3 py-2 bg-[#1F2937] hover:bg-[#2D3748] border border-[#374151] hover:border-gray-500 rounded-lg text-white font-mono text-[10px] font-bold cursor-pointer transition flex items-center justify-center gap-1.5 shadow"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                  Coagulant dressing
                </button>
              </div>

            </div>
          </div>

          {/* Section E: Physician Note-Taker & Chrono Surgical Timeline */}
          <div className="bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 flex flex-col gap-4 shadow-md flex-1 min-h-[350px]">
            <div className="flex items-center justify-between border-b border-[#1F2937] pb-2.5">
              <div className="flex items-center gap-2">
                <PenTool className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                  Real-time Surgical Timeline Logs
                </h3>
              </div>
              <span className="text-[9px] font-mono text-gray-500 whitespace-nowrap">Chronology Record</span>
            </div>

            {/* Note submission form */}
            <form onSubmit={handleCustomNoteSubmit} className="flex gap-2">
              <input
                id="p_custom_note_input"
                type="text"
                placeholder="Type clinician memo or surgical log entry..."
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                className="flex-1 bg-[#0A0B0D]/90 border border-[#1F2937] rounded-lg px-3 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-emerald-500/60"
              />
              <button
                id="p_submit_custom_btn"
                type="submit"
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold cursor-pointer transition flex items-center justify-center gap-1 shadow-md"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </form>

            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-mono text-gray-500 uppercase tracking-wider">Auxiliary quick-log triggers:</label>
              <div className="flex flex-wrap gap-1.5 font-mono text-[9px] uppercase">
                <button 
                  id="p_log_fascia"
                  type="button"
                  onClick={() => handleQuickLog("Fascia tissue layer successfully opened.")}
                  className="px-2 py-1 rounded bg-[#0A0B0D] hover:bg-[#1F2937] border border-[#1F2937] cursor-pointer text-gray-400 hover:text-white transition"
                >
                  Fascia layer open
                </button>
                <button 
                  id="p_log_bleeder"
                  type="button"
                  onClick={() => handleQuickLog("Localized micro-bleeder identified & coagulated.")}
                  className="px-2 py-1 rounded bg-[#0A0B0D] hover:bg-[#1F2937] border border-[#1F2937] cursor-pointer text-gray-400 hover:text-white transition"
                >
                  Bleeder sealed
                </button>
                <button 
                  id="p_log_hemo"
                  type="button"
                  onClick={() => handleQuickLog("Cavity hemostasis verified by clinician.")}
                  className="px-2 py-1 rounded bg-[#0A0B0D] hover:bg-[#1F2937] border border-[#1F2937] cursor-pointer text-gray-400 hover:text-white transition"
                >
                  Hemostasis clear
                </button>
              </div>
            </div>

            {/* Scrollable Timeline */}
            <div className="flex-1 overflow-y-auto bg-[#0A0B0D]/80 border border-[#1F2937] rounded-lg p-3 max-h-[300px] min-h-[160px] flex flex-col gap-2.5 font-mono text-[10px]">
              {timelineEvents.map((event) => (
                <div key={event.id} className="flex gap-2.5 items-start text-xs border-b border-[#1F2937]/35 pb-2 last:border-b-0">
                  <span className="text-gray-650 shrink-0 font-bold bg-[#1F2937]/50 text-[10px] text-gray-400 px-1.5 py-0.5 rounded">
                    {event.time}
                  </span>
                  
                  <div className="flex-1 leading-normal">
                    {event.type === 'warning' && (
                      <span className="text-rose-450 font-black tracking-wider uppercase mr-1">
                        [Trauma alert]
                      </span>
                    )}
                    {event.type === 'success' && (
                      <span className="text-emerald-400 font-bold tracking-wider uppercase mr-1">
                        [Status clear]
                      </span>
                    )}
                    {event.type === 'action' && (
                      <span className="text-blue-400 font-bold tracking-wider uppercase mr-1">
                        [Procedural act]
                      </span>
                    )}
                    <span className="text-gray-300 font-sans text-[11px]">
                      {event.text}
                    </span>
                  </div>
                </div>
              ))}
            </div>

          </div>

        </div>

      </div>
    </div>
  );
};
