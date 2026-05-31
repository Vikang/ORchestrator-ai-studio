import React, { useRef, useEffect, useState } from 'react';
import { 
  Play, 
  RotateCcw, 
  Activity, 
  Eye, 
  Cpu, 
  ShieldAlert, 
  Crosshair, 
  Settings, 
  Zap, 
  CheckCircle2, 
  HelpCircle,
  TrendingDown,
  X
} from 'lucide-react';
import { ClinicalScenario, ScenarioStructure } from '../data/scenarios';
import { PathNode, SurgicalToolMode, VisionViewMode } from '../types';

interface SurgicalCanvasProps {
  scenario: ClinicalScenario;
  toolMode: SurgicalToolMode;
  viewMode: VisionViewMode;
  autoNavigate: boolean;
  stabilizationActive: boolean;
  motionJitter: number; // 0 to 3 index
  pathNodes: PathNode[];
  setPathNodes: React.Dispatch<React.SetStateAction<PathNode[]>>;
  activeLayerId: string;
  onExecutionComplete: (suturesDelta: number) => void;
  overrideActive: boolean;
  setOverrideActive: React.Dispatch<React.SetStateAction<boolean>>;
  isEmergencyActive?: boolean;
}

interface Bleeder {
  id: string;
  x: number;
  y: number;
  size: number;
  intensity: number;
}

export const SurgicalCanvas: React.FC<SurgicalCanvasProps> = ({
  scenario,
  toolMode,
  viewMode,
  autoNavigate,
  stabilizationActive,
  motionJitter,
  pathNodes,
  setPathNodes,
  activeLayerId,
  onExecutionComplete,
  overrideActive,
  setOverrideActive,
  isEmergencyActive = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [activeStructureHover, setActiveStructureHover] = useState<ScenarioStructure | null>(null);
  const [executionIndex, setExecutionIndex] = useState<number>(-1); // -1 = idle, >=0 = index of current segment path execution
  const [executionProgress, setExecutionProgress] = useState<number>(0); // 0 to 1 along current segment
  const [toolPos, setToolPos] = useState<{ x: number; y: number }>({ x: 100, y: 100 });
  const [bleeders, setBleeders] = useState<Bleeder[]>([]);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [driftOffset, setDriftOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stabilizedTargetOffset, setStabilizedTargetOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Suture lines state. Connecting suture anchors clicked by user
  const [sutureLines, setSutureLines] = useState<{ p1: { x: number; y: number }, p2: { x: number; y: number } }[]>([]);
  const [pendingSuturePoint, setPendingSuturePoint] = useState<{ x: number; y: number } | null>(null);

  // Stats logs
  const [cvTrackingAccuracy, setCvTrackingAccuracy] = useState<number>(99.8);
  const [micrometersDeviation, setMicrometersDeviation] = useState<number>(45);

  // Local state for animation timers
  const pulseAngleRef = useRef<number>(0);
  const respiratoryAngleRef = useRef<number>(0);
  const executeTimerRef = useRef<number | null>(null);

  // Clear path and alerts on scenario swap
  useEffect(() => {
    setPathNodes([]);
    setBleeders([]);
    setSutureLines([]);
    setPendingSuturePoint(null);
    setExecutionIndex(-1);
    setExecutionProgress(0);
    setAlertMessage(null);
    setActiveStructureHover(null);
  }, [scenario]);

  // Handoff emergency gantry lock
  useEffect(() => {
    if (isEmergencyActive) {
      setExecutionIndex(-1);
      setExecutionProgress(0);
      setAlertMessage("EMERGENCY SHUTDOWN ACTIVATED: All gantry motion targets locked by Attending Physician.");
    } else {
      setAlertMessage(null);
    }
  }, [isEmergencyActive]);

  // Handle auto-correction when active structures or path-nodes are placed
  const checkProximityAndAutoCorrect = (nodes: PathNode[]): PathNode[] => {
    if (nodes.length === 0) return [];
    
    let updated = [...nodes];
    let changed = false;

    // Check collision threshold for structures
    updated = updated.map((node) => {
      let isRisk = false;
      let minDistance = 999;
      let riskStructureName = "";

      scenario.structures.forEach((struct) => {
        let dist = 999;
        if (struct.shape === 'line' || struct.shape === 'curve') {
          // Simplistic point-to-segment proximity check
          const [sx1, sy1, sx2, sy2] = struct.coords;
          const px = node.x;
          const py = node.y;
          const l2 = (sx2 - sx1) ** 2 + (sy2 - sy1) ** 2;
          if (l2 === 0) {
            dist = Math.sqrt((px - sx1) ** 2 + (py - sy1) ** 2);
          } else {
            let t = ((px - sx1) * (sx2 - sx1) + (py - sy1) * (sy2 - sy1)) / l2;
            t = Math.max(0, Math.min(1, t));
            const projX = sx1 + t * (sx2 - sx1);
            const projY = sy1 + t * (sy2 - sy1);
            dist = Math.sqrt((px - projX) ** 2 + (py - projY) ** 2);
          }
        } else if (struct.shape === 'circle') {
          const [cx, cy, r] = struct.coords;
          dist = Math.sqrt((node.x - cx) ** 2 + (node.y - cy) ** 2) - r;
          dist = Math.max(0, dist);
        }

        if (dist < 28) { // 28 pixels alert margin (~2.5mm scale)
          isRisk = true;
          if (dist < minDistance) {
            minDistance = dist;
            riskStructureName = struct.name;
          }
        }
      });

      // Nerve sheath collision gets extra warnings
      if (isRisk) {
        if (autoNavigate && !overrideActive) {
          // Autopilot: Bend path node away from target structure by pushing it away radially
          changed = true;
          // Find vector push
          // Simplistic push: just shift node slightly in Y direction or X direction
          const pushX = Math.round((Math.random() < 0.5 ? -35 : 35));
          const pushY = Math.round((Math.random() < 0.5 ? -35 : 35));
          
          return {
            ...node,
            x: Math.max(10, Math.min(390, node.x + pushX)),
            y: Math.max(10, Math.min(390, node.y + pushY)),
            status: 'completed', // autoCorrect marked as clear
          };
        } else {
          return { ...node, status: 'warning' };
        }
      } else {
        return { ...node, status: 'pending' };
      }
    });

    if (changed && autoNavigate && !overrideActive) {
      setAlertMessage("COLLISION RISK IMMINENT: Autopilot trajectory auto-corrected.");
      setTimeout(() => setAlertMessage(null), 3000);
    }

    return updated;
  };

  // Canvas interaction
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);

    if (toolMode === 'incision_plan') {
      const activeLayer = scenario.layers.find(l => l.id === activeLayerId);
      const approxDepth = activeLayer ? parseFloat(activeLayer.depthRange.split(' ')[0]) + 1.0 : 2.0;

      const newNode: PathNode = {
        id: `node_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        x,
        y,
        depth: approxDepth,
        status: 'pending',
        errorOffset: { x: 0, y: 0 }
      };

      const updatedNodes = checkProximityAndAutoCorrect([...pathNodes, newNode]);
      setPathNodes(updatedNodes);
    } else if (toolMode === 'suturing') {
      if (!pendingSuturePoint) {
        setPendingSuturePoint({ x, y });
      } else {
        // Form a stitch stitch line
        setSutureLines([...sutureLines, { p1: pendingSuturePoint, p2: { x, y } }]);
        setPendingSuturePoint(null);
        onExecutionComplete(1); // Increment stitch count
      }
    } else if (toolMode === 'laser_coagulate') {
      // Fire therapeutic laser to clean closest bleeding point
      setBleeders(prev => prev.filter(b => {
        const dist = Math.sqrt((b.x - x) ** 2 + (b.y - y) ** 2);
        return dist > 35; // clean any within 35px
      }));
    } else if (toolMode === 'inspect') {
      // Look for custom structure selection on click
      let clickedStruct: ScenarioStructure | null = null;
      scenario.structures.forEach((struct) => {
        let dist = 999;
        if (struct.shape === 'line' || struct.shape === 'curve') {
          const [sx1, sy1, sx2, sy2] = struct.coords;
          const l2 = (sx2 - sx1) ** 2 + (sy2 - sy1) ** 2;
          if (l2 === 0) {
            dist = Math.sqrt((x - sx1) ** 2 + (y - sy1) ** 2);
          } else {
            let t = ((x - sx1) * (sx2 - sx1) + (y - sy1) * (sy2 - sy1)) / l2;
            t = Math.max(0, Math.min(1, t));
            dist = Math.sqrt((x - (sx1 + t * (sx2 - sx1))) ** 2 + (y - (sy1 + t * (sy2 - sy1))) ** 2);
          }
        } else if (struct.shape === 'circle') {
          const [cx, cy, r] = struct.coords;
          dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) - r;
          dist = Math.max(0, dist);
        }

        if (dist < 20) {
          clickedStruct = struct;
        }
      });
      setActiveStructureHover(clickedStruct);
    }
  };

  // Run autonomous surgical trajectory simulation
  const startTrajectoryIncision = () => {
    if (pathNodes.length < 2) {
      setAlertMessage("INSUFFICIENT NODES: Please plan at least 2 pathway waypoints.");
      setTimeout(() => setAlertMessage(null), 3000);
      return;
    }
    setBleeders([]);
    setExecutionIndex(0);
    setExecutionProgress(0);
  };

  const clearAllPlanning = () => {
    setPathNodes([]);
    setBleeders([]);
    setSutureLines([]);
    setPendingSuturePoint(null);
    setExecutionIndex(-1);
    setExecutionProgress(0);
    setAlertMessage(null);
  };

  // Animation ticks and canvas painter
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrame: number;

    const tick = () => {
      // Step 1: Update Pulsing structures angles
      pulseAngleRef.current += (scenario.vitals.heartRate / 60) * 0.05;
      respiratoryAngleRef.current += (scenario.vitals.respiratoryRate / 60) * 0.02;

      // Pulse bounce
      const pulseScalar = 1 + Math.sin(pulseAngleRef.current) * 0.08;
      // Respiration sway
      const respShiftX = Math.sin(respiratoryAngleRef.current) * 3.5 * motionJitter;
      const respShiftY = Math.cos(respiratoryAngleRef.current) * 2.0 * motionJitter;

      // Random jitter simulation
      const randomNoiseX = (Math.random() - 0.5) * 1.5 * motionJitter;
      const randomNoiseY = (Math.random() - 0.5) * 1.5 * motionJitter;

      // Base anatomical movement translation
      const anatomyDriftX = respShiftX + randomNoiseX;
      const anatomyDriftY = respShiftY + randomNoiseY;

      setDriftOffset({ x: anatomyDriftX, y: anatomyDriftY });

      // Stabilization compensator loop
      let stabilizerX = 0;
      let stabilizerY = 0;
      if (stabilizationActive) {
        // Gyro offsets perfectly counter raw displacement
        stabilizerX = -anatomyDriftX * 0.95; // 95% perfect compensation coupling
        stabilizerY = -anatomyDriftY * 0.94;
        setCvTrackingAccuracy(Math.max(98.8, 99.9 - (motionJitter * 0.3)));
        setMicrometersDeviation(Math.round(20 + motionJitter * 12));
      } else {
        stabilizerX = 0;
        stabilizerY = 0;
        setCvTrackingAccuracy(Math.max(82.5, 96.5 - (motionJitter * 5.4)));
        setMicrometersDeviation(Math.round(180 + motionJitter * 185));
      }

      setStabilizedTargetOffset({ x: stabilizerX, y: stabilizerY });

      // Process robotic execution trajectory translation
      if (executionIndex >= 0 && executionIndex < pathNodes.length - 1) {
        const startNode = pathNodes[executionIndex];
        const endNode = pathNodes[executionIndex + 1];
        
        // Speed scaling
        const speed = 0.025; // 40 ticks per segment execution
        const nextProgress = executionProgress + speed;
        
        if (nextProgress >= 1.0) {
          // Check collision with structure *at* end of segment
          checkIncisionCollision(endNode.x, endNode.y);
          
          if (executionIndex + 2 < pathNodes.length) {
            setExecutionIndex(executionIndex + 1);
            setExecutionProgress(0);
          } else {
            // Execution done
            setExecutionIndex(-1);
            setExecutionProgress(0);
            onExecutionComplete(0); // Trigger complete callback
            setAlertMessage("TRAJECTORY COMPLETE: Soft tissue incision fully verified.");
            setTimeout(() => setAlertMessage(null), 3500);
          }
        } else {
          setExecutionProgress(nextProgress);
          const currentX = startNode.x + (endNode.x - startNode.x) * nextProgress;
          const currentY = startNode.y + (endNode.y - startNode.y) * nextProgress;
          setToolPos({ x: currentX, y: currentY });

          // Check real-time continuous collision checks along trajectory path
          checkIncisionCollision(currentX, currentY);
        }
      }

      // ----------------------------------------------------
      // DRAW CANVAS DRAWING LOOPS
      // ----------------------------------------------------
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // A: Base tissues backgrounds depending on viewing profile
      drawAnatomicalLayerBackground(ctx, viewMode, activeLayerId);

      // B: Draw static organic tissue fibers/ribs (affected by movement displacement)
      drawTissueTextureFibers(ctx, anatomyDriftX, anatomyDriftY);

      // C: Draw Scenario critical structures
      scenario.structures.forEach((struct) => {
        drawCriticalStructure(ctx, struct, pulseScalar, anatomyDriftX, anatomyDriftY, viewMode);
      });

      // D: Draw computer vision bounding frames and tags (locking coordinates)
      drawComputerVisionBoundingBoxes(ctx, anatomyDriftX, anatomyDriftY, viewMode, anatomyDriftX + stabilizerX, anatomyDriftY + stabilizerY);

      // E: Draw Suture Stitch Lines
      drawSutureStitchLines(ctx);

      // F: Draw Planned Incision Path trajectories
      drawPlannedPathway(ctx, anatomyDriftX + stabilizerX, anatomyDriftY + stabilizerY);

      // G: Draw Active Bleeders
      drawBleeders(ctx, anatomyDriftX, anatomyDriftY);

      // H: Draw Robotic Surgical Tool Gantry & laser beam
      drawActiveSurgicalTool(ctx, anatomyDriftX + stabilizerX, anatomyDriftY + stabilizerY);

      // I: Draw Overlay HUD specs
      drawHUDAircraftSights(ctx);

      animFrame = requestAnimationFrame(tick);
    };

    animFrame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animFrame);
  }, [scenario, viewMode, pathNodes, executionIndex, executionProgress, toolMode, activeLayerId, motionJitter, stabilizationActive, sutureLines, pendingSuturePoint, bleeders]);

  // Check collision mechanics and trigger bleed points
  const checkIncisionCollision = (x: number, y: number) => {
    // Check if point coordinates intersect too closely with any structure
    scenario.structures.forEach((struct) => {
      let distance = 999;
      if (struct.shape === 'line' || struct.shape === 'curve') {
        const [sx1, sy1, sx2, sy2] = struct.coords;
        const l2 = (sx2 - sx1) ** 2 + (sy2 - sy1) ** 2;
        if (l2 === 0) {
          distance = Math.sqrt((x - sx1) ** 2 + (y - sy1) ** 2);
        } else {
          let t = ((x - sx1) * (sx2 - sx1) + (y - sy1) * (sy2 - sy1)) / l2;
          t = Math.max(0, Math.min(1, t));
          distance = Math.sqrt((x - (sx1 + t * (sx2 - sx1))) ** 2 + (y - (sy1 + t * (sy2 - sy1))) ** 2);
        }
      } else if (struct.shape === 'circle') {
        const [cx, cy, r] = struct.coords;
        distance = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) - r;
        distance = Math.max(0, distance);
      }

      // Critical engagement collision if distance < 18 pixels (~1.6mm threshold damage scale)
      if (distance < 16) {
        if (struct.type === 'artery') {
          // Spawn bleeder!
          const exists = bleeders.some(b => Math.sqrt((b.x - x) ** 2 + (b.y - y) ** 2) < 25);
          if (!exists) {
            setBleeders(prev => [...prev, {
              id: `bleed_${Date.now()}_${Math.random()}`,
              x,
              y,
              size: 5,
              intensity: 1.0
            }]);
            setAlertMessage(`CRITICAL COLLISION ERUPTION: ${struct.name} ruptured! Hemorrhage detected.`);
            setTimeout(() => setAlertMessage(null), 4000);
          }
        } else if (struct.type === 'nerve') {
          // Visual shock warning
          setAlertMessage(`NEURO TRAUMA DETECTED: Demarcation micro-damage along ${struct.name}!`);
          setTimeout(() => setAlertMessage(null), 4000);
        }
      }
    });
  };

  // ----------------------------------------------------
  // RENDER HELPERS - BACKGROUND TISSUE
  // ----------------------------------------------------
  const drawAnatomicalLayerBackground = (ctx: CanvasRenderingContext2D, mode: VisionViewMode, layerId: string) => {
    const width = 400;
    const height = 400;

    if (mode === 'visible') {
      // Natural tissues gradient
      const grad = ctx.createRadialGradient(200, 200, 50, 200, 200, 280);
      grad.addColorStop(0, '#e5a594'); // deep healthy flesh (visible sub-derm)
      grad.addColorStop(0.6, '#cc8976');
      grad.addColorStop(1, '#ab6d5d'); // darker peripheral exposure margins
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    } else if (mode === 'infrared') {
      // Infrared warm thermo gradient
      ctx.fillStyle = '#1c0a2e'; // deep dark purple base
      ctx.fillRect(0, 0, width, height);

      // Warm glow areas (muscle regions heat signature)
      const gradHeat = ctx.createRadialGradient(180, 220, 20, 180, 220, 150);
      gradHeat.addColorStop(0, 'rgba(235, 94, 40, 0.25)'); // glowing yellow-orange hot spot
      gradHeat.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradHeat;
      ctx.fillRect(0, 0, width, height);
    } else if (mode === 'segmentation') {
      // Dark command visual screen
      ctx.fillStyle = '#0a0d16'; // sleek aerospace command panel background
      ctx.fillRect(0, 0, width, height);

      // Core workspace frame border
      ctx.strokeStyle = 'rgba(74, 85, 104, 0.15)';
      ctx.strokeRect(4, 4, width - 8, height - 8);
    } else if (mode === 'ultrasound') {
      // Monochrome grey scan lines
      ctx.fillStyle = '#080808';
      ctx.fillRect(0, 0, width, height);

      // Ultrasound acoustic beams
      const radialBeam = ctx.createRadialGradient(200, 0, 15, 200, 0, 390);
      radialBeam.addColorStop(0, '#101010');
      radialBeam.addColorStop(0.5, '#0c0c0c');
      radialBeam.addColorStop(1, '#020202');
      ctx.fillStyle = radialBeam;
      ctx.fillRect(0, 0, width, height);
    }
  };

  const drawTissueTextureFibers = (ctx: CanvasRenderingContext2D, dx: number, dy: number) => {
    ctx.save();
    ctx.translate(dx, dy);

    // Subtle tissue cell walls/sheaths for realism
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    if (viewMode === 'visible') ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    if (viewMode === 'infrared') ctx.strokeStyle = 'rgba(255, 120, 200, 0.06)';
    if (viewMode === 'ultrasound') ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';

    ctx.lineWidth = 1;
    // Draw abstract tissue connective lattice lines
    for (let idx = 0; idx < 10; idx++) {
      ctx.beginPath();
      ctx.moveTo(30 + idx * 45, 0);
      ctx.bezierCurveTo(45 + idx * 45, 100, 15 + idx * 45, 280, 50 + idx * 45, 400);
      ctx.stroke();
    }

    ctx.restore();
  };

  // ----------------------------------------------------
  // RENDER HELPERS - STRUCTURES
  // ----------------------------------------------------
  const drawCriticalStructure = (
    ctx: CanvasRenderingContext2D, 
    struct: ScenarioStructure, 
    pulse: number, 
    dx: number, 
    dy: number, 
    mode: VisionViewMode
  ) => {
    ctx.save();
    ctx.translate(dx, dy);

    const isArtery = struct.type === 'artery';
    const isVein = struct.type === 'vein';
    const isNerve = struct.type === 'nerve';
    const isBone = struct.type === 'bone';

    let strokeColor = '';
    let fillColor = '';
    let lineWidth = 12;

    // View-dependent color pairing
    if (mode === 'visible') {
      strokeColor = isArtery ? '#c53030' : isVein ? '#2b6cb0' : isNerve ? '#ecc94b' : isBone ? '#e2e8f0' : '#4a5568';
      fillColor = isArtery ? '#e53e3e' : isVein ? '#3182ce' : isNerve ? '#ecc94b' : isBone ? '#edf2f7' : '#718096';
      lineWidth = isArtery ? 14 * pulse : isVein ? 12 : isNerve ? 3 : isBone ? 90 : 25;
    } else if (mode === 'infrared') {
      // Hot pulsing arteries, cool veins, medium-temperature nerves
      strokeColor = isArtery ? '#ff4d00' : isVein ? '#4400aa' : isNerve ? '#44cc22' : isBone ? '#1a202c' : '#2d3748';
      fillColor = isArtery ? '#ffa500' : isVein ? '#000080' : isNerve ? '#32cd32' : isBone ? '#0a0e17' : '#1a202c';
      lineWidth = isArtery ? 16 * pulse : isVein ? 11 : isNerve ? 3 : isBone ? 90 : 25;

      // Glow effect for warm pulsing artery
      if (isArtery) {
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff2200';
      }
    } else if (mode === 'segmentation') {
      // High contrast outline classifications
      strokeColor = isArtery ? 'rgba(239, 68, 68, 0.7)' : isVein ? 'rgba(59, 130, 246, 0.7)' : isNerve ? 'rgba(234, 179, 8, 0.7)' : isBone ? 'rgba(107, 114, 128, 0.7)' : 'rgba(147, 51, 234, 0.7)';
      fillColor = isArtery ? 'rgba(239, 68, 68, 0.15)' : isVein ? 'rgba(59, 130, 246, 0.15)' : isNerve ? 'rgba(234, 179, 8, 0.15)' : isBone ? 'rgba(107, 114, 128, 0.15)' : 'rgba(147, 51, 234, 0.15)';
      lineWidth = isArtery ? 10 * pulse : isVein ? 9 : isNerve ? 2 : isBone ? 80 : 22;
    } else if (mode === 'ultrasound') {
      // Reflection mappings: bone reflects super bright, blood-filled arteries/veins are dark voids
      strokeColor = isArtery ? '#0c0c0c' : isVein ? '#080808' : isNerve ? '#505050' : isBone ? '#eeeeee' : '#202020';
      fillColor = isArtery ? '#020202' : isVein ? '#010101' : isNerve ? '#333333' : isBone ? '#ffffff' : '#111111';
      lineWidth = isArtery ? 12 * pulse : isVein ? 10 : isNerve ? 2 : isBone ? 88 : 20;

      if (isBone) {
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#ffffff';
      }
    }

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isNerve) {
      ctx.setLineDash([6, 5]); // dashed yellow nerve fibres standard representation
    }

    // Drawing shapes
    if (struct.shape === 'line') {
      const [sx1, sy1, sx2, sy2] = struct.coords;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();

      if (mode === 'segmentation') {
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.arc(sx1, sy1, lineWidth / 2, 0, Math.PI * 2);
        ctx.arc(sx2, sy2, lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (struct.shape === 'curve') {
      const [sx1, sy1, cpx, cpy, sx2, sy2] = struct.coords;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.quadraticCurveTo(cpx, cpy, sx2, sy2);
      ctx.stroke();
    } else if (struct.shape === 'circle') {
      const [cx, cy, r] = struct.coords;
      ctx.fillStyle = fillColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.setLineDash([]); // clear lines dash
    ctx.shadowBlur = 0; // clear glows
    ctx.restore();
  };

  // Draw simulated computer vision outlines overlays
  const drawComputerVisionBoundingBoxes = (
    ctx: CanvasRenderingContext2D, 
    dx: number, 
    dy: number, 
    mode: VisionViewMode,
    compensatedX: number,
    compensatedY: number
  ) => {
    if (mode !== 'segmentation' && mode !== 'visible') return;

    ctx.save();
    // Bounding frames attach directly to real movement coordinates (dx, dy)
    ctx.translate(dx, dy);

    scenario.structures.forEach((struct) => {
      // Compute structure center/bounding box
      let minX = 400, maxX = 0, minY = 400, maxY = 0;
      
      if (struct.shape === 'line') {
        const [sx1, sy1, sx2, sy2] = struct.coords;
        minX = Math.min(sx1, sx2);
        maxX = Math.max(sx1, sx2);
        minY = Math.min(sy1, sy2);
        maxY = Math.max(sy1, sy2);
      } else if (struct.shape === 'curve') {
        const [sx1, sy1, cpx, cpy, sx2, sy2] = struct.coords;
        minX = Math.min(sx1, cpx, sx2);
        maxX = Math.max(sx1, cpx, sx2);
        minY = Math.min(sy1, cpy, sy2);
        maxY = Math.max(sy1, cpy, sy2);
      } else if (struct.shape === 'circle') {
        const [cx, cy, r] = struct.coords;
        minX = cx - r;
        maxX = cx + r;
        minY = cy - r;
        maxY = cy + r;
      }

      // Add small padding box
      const pad = 12;
      minX -= pad; maxX += pad;
      minY -= pad; maxY += pad;

      const boxWidth = maxX - minX;
      const boxHeight = maxY - minY;

      // Draw dashed tech bbox frame
      ctx.strokeStyle = struct.type === 'artery' ? 'rgba(239, 68, 68, 0.4)' : struct.type === 'vein' ? 'rgba(59, 130, 246, 0.4)' : struct.type === 'nerve' ? 'rgba(234, 179, 8, 0.6)' : 'rgba(156, 163, 175, 0.4)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(minX, minY, boxWidth, boxHeight);
      ctx.setLineDash([]);

      // Draw anchor corners
      const cornerLen = 8;
      ctx.strokeStyle = struct.type === 'artery' ? '#ef4444' : struct.type === 'vein' ? '#3b82f6' : struct.type === 'nerve' ? '#eab308' : '#9ca3af';
      ctx.lineWidth = 2;
      
      // Top Left corner
      ctx.beginPath(); ctx.moveTo(minX, minY + cornerLen); ctx.lineTo(minX, minY); ctx.lineTo(minX + cornerLen, minY); ctx.stroke();
      // Top Right corner
      ctx.beginPath(); ctx.moveTo(maxX, minY + cornerLen); ctx.lineTo(maxX, minY); ctx.lineTo(maxX - cornerLen, minY); ctx.stroke();
      // Bottom Left corner
      ctx.beginPath(); ctx.moveTo(minX, maxY - cornerLen); ctx.lineTo(minX, maxY); ctx.lineTo(minX + cornerLen, maxY); ctx.stroke();
      // Bottom Right corner
      ctx.beginPath(); ctx.moveTo(maxX, maxY - cornerLen); ctx.lineTo(maxX, maxY); ctx.lineTo(maxX - cornerLen, maxY); ctx.stroke();

      // BBox ID Tag Label
      ctx.shadowBlur = 0;
      ctx.fillStyle = struct.type === 'artery' ? '#ef4444' : struct.type === 'vein' ? '#3b82f6' : struct.type === 'nerve' ? '#eab308' : '#9ca3af';
      ctx.font = "8px 'Fira Code', 'JetBrains Mono', monospace";
      const tag = `${struct.type.toUpperCase()} [${struct.name.substr(0, 10)}...]`;
      ctx.fillText(tag, minX + 2, minY - 3);

      // Depth notation label index
      const depthLabel = `d:${struct.depth}mm`;
      ctx.fillText(depthLabel, maxX - ctx.measureText(depthLabel).width - 2, minY - 3);
    });

    ctx.restore();
  };

  // Draw stitch lines connecting user anchors
  const drawSutureStitchLines = (ctx: CanvasRenderingContext2D) => {
    if (sutureLines.length === 0 && !pendingSuturePoint) return;

    ctx.save();
    // Drawn relative to static visual plane
    ctx.strokeStyle = '#38bdf8'; // glowing bright suture cyan
    ctx.lineWidth = 2;

    sutureLines.forEach((sut) => {
      // Draw standard suture arch line
      ctx.beginPath();
      ctx.moveTo(sut.p1.x, sut.p1.y);
      // Curve line upwards slightly to simulate slack thread
      const midX = (sut.p1.x + sut.p2.x) / 2;
      const midY = (sut.p1.y + sut.p2.y) / 2 - 12;
      ctx.quadraticCurveTo(midX, midY, sut.p2.x, sut.p2.y);
      ctx.stroke();

      // Draw anchor cross at both stitch ends
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.arc(sut.p1.x, sut.p1.y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sut.p2.x, sut.p2.y, 4, 0, Math.PI * 2); ctx.fill();

      // Draw tiny simulated surgical suture knot loops
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(midX, midY - 3, 5, 0, Math.PI * 1.6);
      ctx.stroke();
    });

    // Draw active click feedback if placing anchors
    if (pendingSuturePoint) {
      ctx.strokeStyle = '#f43f5e'; // helper rose color
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pendingSuturePoint.x, pendingSuturePoint.y, 6, 0, Math.PI * 2);
      ctx.stroke();
      
      // Dashed cursor link
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pendingSuturePoint.x, pendingSuturePoint.y);
      ctx.lineTo(toolPos.x, toolPos.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  };

  // Draw planned surgical trajectory waypoints
  const drawPlannedPathway = (ctx: CanvasRenderingContext2D, dx: number, dy: number) => {
    if (pathNodes.length === 0) return;

    ctx.save();
    // If stabilization is disabled, paths "float" relative to offset drift because tool is laggy.
    // If stabilization is active, paths lock perfectly to physical anatomical frames.
    ctx.translate(dx, dy);

    ctx.lineWidth = 3;

    // Draw lines connecting waypoints
    for (let i = 0; i < pathNodes.length - 1; i++) {
      const p1 = pathNodes[i];
      const p2 = pathNodes[i + 1];

      // Segment safe vs alert color matching
      const hasConflict = p1.status === 'warning' || p2.status === 'warning';
      ctx.strokeStyle = hasConflict ? 'rgba(239, 68, 68, 0.75)' : 'rgba(34, 211, 238, 0.8)'; // pulsing red if collision hazard
      
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // Draw waypoint nodes rings
    pathNodes.forEach((node, i) => {
      const isExecuted = i < executionIndex;
      const isActive = i === executionIndex;
      const isAlert = node.status === 'warning';

      // Outer ring outer bounds
      ctx.fillStyle = isAlert ? '#ef4444' : isExecuted ? 'rgba(16, 185, 129, 0.6)' : 'rgba(34, 211, 238, 0.5)';
      ctx.beginPath();
      ctx.arc(node.x, node.y, 7, 0, Math.PI * 2);
      ctx.fill();

      // Inner dot core
      ctx.fillStyle = isAlert ? '#fee2e2' : isActive ? '#ffffff' : '#030712';
      ctx.beginPath();
      ctx.arc(node.x, node.y, 3, 0, Math.PI * 2);
      ctx.fill();

      // Waypoint index tag indicator labels
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = "9px 'Fira Code', 'JetBrains Mono', monospace";
      ctx.fillText(`W:${i + 1}`, node.x + 10, node.y + 4);
    });

    ctx.restore();
  };

  const drawBleeders = (ctx: CanvasRenderingContext2D, dx: number, dy: number) => {
    if (bleeders.length === 0) return;

    ctx.save();
    ctx.translate(dx, dy);

    bleeders.forEach((bleeder) => {
      // Pulsing blooming blood pooling visual effect
      const radius = bleeder.size + (Math.sin(Date.now() * 0.01) * 3);
      
      const grad = ctx.createRadialGradient(bleeder.x, bleeder.y, 2, bleeder.x, bleeder.y, radius * 1.5);
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.95)'); // hyper arterial rich red
      grad.addColorStop(0.5, 'rgba(185, 28, 28, 0.7)');
      grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bleeder.x, bleeder.y, radius * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Heat signature indicator if infrared enabled
      if (viewMode === 'infrared') {
        const irrGrad = ctx.createRadialGradient(bleeder.x, bleeder.y, 1, bleeder.x, bleeder.y, radius * 1.1);
        irrGrad.addColorStop(0, '#ffffff'); // extremely hot spot bleed
        irrGrad.addColorStop(0.4, '#ffff00');
        irrGrad.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.fillStyle = irrGrad;
        ctx.beginPath();
        ctx.arc(bleeder.x, bleeder.y, radius * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Small drip bubbles
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(bleeder.x + Math.sin(Date.now() * 0.005) * 4, bleeder.y + (Date.now() % 50) * 0.15, 2, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  };

  // Draw robotic laser surgical tool tip gantry
  const drawActiveSurgicalTool = (ctx: CanvasRenderingContext2D, compensatedDX: number, compensatedDY: number) => {
    // Tool follow active tracking
    let targetX = toolPos.x;
    let targetY = toolPos.y;

    if (executionIndex >= 0) {
      // Calculate active position along nodes
      const startNode = pathNodes[executionIndex];
      const endNode = pathNodes[executionIndex + 1];
      targetX = startNode.x + (endNode.x - startNode.x) * executionProgress;
      targetY = startNode.y + (endNode.y - startNode.y) * executionProgress;
    } else {
      // Static placement
      if (pathNodes.length > 0) {
        targetX = pathNodes[pathNodes.length - 1].x;
        targetY = pathNodes[pathNodes.length - 1].y;
      }
    }

    ctx.save();
    // Stabilized coordinate space relative
    ctx.translate(compensatedDX, compensatedDY);

    // Laser fire trajectory light line
    if (executionIndex >= 0 && (toolMode === 'incision_execute' || toolMode === 'incision_plan')) {
      const pulseLaser = Math.random() > 0.3;
      if (pulseLaser) {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.8)'; // crimson laser line cut
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#f43f5e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(targetX, targetY);
        // laser originates standard from top center scanner head
        ctx.lineTo(200, -30);
        ctx.stroke();
      }
    }

    // Laser tip crosshairs
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(targetX, targetY, 11, 0, Math.PI * 2);
    ctx.stroke();

    // Four surgical targeting axes lines
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(targetX - 16, targetY); ctx.lineTo(targetX - 7, targetY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(targetX + 7, targetY); ctx.lineTo(targetX + 16, targetY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(targetX, targetY - 16); ctx.lineTo(targetX, targetY - 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(targetX, targetY + 7); ctx.lineTo(targetX, targetY + 16); ctx.stroke();

    // Laser emitter nozzle circle
    ctx.fillStyle = '#374151';
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(targetX, targetY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  };

  const drawHUDAircraftSights = (ctx: CanvasRenderingContext2D) => {
    // Sights and overlay grid ticks
    ctx.save();
    
    // Digital coordinate crosshairs at center
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    if (viewMode === 'segmentation') ctx.strokeStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.lineWidth = 1;
    
    // Grid lines vertical
    for (let x = 40; x < 400; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 400); ctx.stroke();
    }
    // Grid lines horizontal
    for (let y = 40; y < 400; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(400, y); ctx.stroke();
    }

    // Left sidebar vertical range bar scales
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    if (viewMode === 'segmentation') ctx.fillStyle = 'rgba(16, 185, 129, 0.6)';
    ctx.font = "8px monospace";
    for (let indexVal = 50; indexVal < 400; indexVal += 100) {
      ctx.fillText(`Y:${indexVal}`, 10, indexVal);
      ctx.beginPath(); ctx.moveTo(5, indexVal); ctx.lineTo(12, indexVal); ctx.stroke();
    }

    // Top horizontal range bar scales
    for (let indexVal = 100; indexVal < 400; indexVal += 100) {
      ctx.fillText(`X:${indexVal}`, indexVal - 12, 16);
      ctx.beginPath(); ctx.moveTo(indexVal, 5); ctx.lineTo(indexVal, 12); ctx.stroke();
    }

    // Safe stabilization focus bounds bounds box
    ctx.strokeStyle = stabilizationActive ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(100, 100, 200, 200);

    // Active corner indicators on focus bounds
    const length = 12;
    ctx.strokeStyle = stabilizationActive ? 'rgba(52, 211, 153, 0.7)' : 'rgba(248, 113, 113, 0.7)';
    ctx.lineWidth = 1.5;
    // Top Left Frame
    ctx.beginPath(); ctx.moveTo(100, 100 + length); ctx.lineTo(100, 100); ctx.lineTo(100 + length, 100); ctx.stroke();
    // Top Right Frame
    ctx.beginPath(); ctx.moveTo(300, 100 + length); ctx.lineTo(300, 100); ctx.lineTo(300 - length, 100); ctx.stroke();
    // Bottom Left Frame
    ctx.beginPath(); ctx.moveTo(100, 300 - length); ctx.lineTo(100, 300); ctx.lineTo(100 + length, 300); ctx.stroke();
    // Bottom Right Frame
    ctx.beginPath(); ctx.moveTo(300, 300 - length); ctx.lineTo(300, 300); ctx.lineTo(300 - length, 300); ctx.stroke();

    ctx.restore();
  };

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Simulation Workspace Header */}
      <div className="flex items-center justify-between bg-[#0D0F12] border border-[#1F2937] rounded-lg px-4 py-2.5 text-xs font-mono shadow-sm">
        <div className="flex items-center gap-2 text-emerald-400 font-bold uppercase tracking-wider">
          <Activity className="w-3.5 h-3.5 animate-pulse" />
          <span>VISION TRACKING FEED</span>
        </div>
        <div className="flex items-center gap-4 text-gray-400">
          <span>COOP: <strong className="text-white">AUTO</strong></span>
          <span>DEV JITTER: <strong className={motionJitter > 1.5 ? "text-amber-500" : "text-gray-300"}>{micrometersDeviation} µm</strong></span>
          <span className="flex items-center gap-1">
            LOCK: 
            <strong className={cvTrackingAccuracy > 95 ? "text-emerald-400" : "text-amber-500"}>
              {cvTrackingAccuracy.toFixed(1)}%
            </strong>
          </span>
        </div>
      </div>

      <div className="relative flex-1 rounded-xl overflow-hidden bg-[#0A0B0D] border border-[#1F2937] shadow-xl flex items-center justify-center min-h-[400px]" ref={containerRef}>
        {/* Actual HTML5 Simulation Surface Canvas */}
        <canvas
          id="surgical-laser-simulation-canvas"
          ref={canvasRef}
          width={400}
          height={400}
          onClick={handleCanvasClick}
          className="border-0 shadow-inner max-w-full aspect-square bg-[#0D0F12] rounded-lg cursor-crosshair hover:brightness-[1.03] transition-all"
        />

        {/* Floating Notification HUD */}
        {alertMessage && (
          <div className="absolute top-4 left-4 right-4 bg-[#0A0B0D]/95 border border-rose-500/50 backdrop-blur-md px-3 py-2.5 rounded-lg text-[11px] font-mono text-rose-300 flex items-center gap-2 animate-bounce shadow-2xl">
            <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0 animate-ping" />
            <span className="flex-1 font-medium tracking-tight whitespace-nowrap overflow-hidden text-ellipsis">
              {alertMessage}
            </span>
          </div>
        )}

        {/* Inspected Structure Info Detail Badge */}
        {toolMode === 'inspect' && activeStructureHover && (
          <div className="absolute top-16 left-4 right-4 bg-[#0A0B0D]/95 border border-[#1F2937] px-3.5 py-3 rounded-lg text-[11px] font-mono text-gray-300 flex flex-col gap-1.5 shadow-2xl z-10 transition-all">
            <div className="flex items-center justify-between border-b border-[#1F2937] pb-1.5">
              <span className="text-gray-500 font-bold uppercase tracking-wider text-[9px]">Structure Analyzed</span>
              <button 
                id="close-structure-inspect-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveStructureHover(null);
                }} 
                className="text-gray-500 hover:text-white cursor-pointer px-1 text-sm font-bold"
              >
                ×
              </button>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex justify-between items-center">
                <span className="text-white font-bold">{activeStructureHover.name}</span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                  activeStructureHover.type === 'artery' ? 'bg-rose-950 text-rose-300 border border-rose-900' :
                  activeStructureHover.type === 'vein' ? 'bg-blue-950 text-blue-300 border border-blue-900' :
                  activeStructureHover.type === 'nerve' ? 'bg-amber-950 text-amber-300 border border-amber-900' :
                  'bg-gray-800 text-gray-300 border border-gray-700'
                }`}>
                  {activeStructureHover.type.toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between text-[10px] text-gray-400">
                <span>Core Depth range: {activeStructureHover.depth} mm</span>
                <span>Critical rating: <strong className={activeStructureHover.importance === 'Do Not Engage' ? 'text-rose-400' : 'text-emerald-400'}>{activeStructureHover.importance}</strong></span>
              </div>
              <p className="text-[10px] text-gray-500 italic mt-0.5 leading-normal">
                {activeStructureHover.type === 'artery' ? "Warning: Direct arterial incision will trigger localized hemorrhage." :
                 activeStructureHover.type === 'nerve' ? "Do not engage yellow nerve sheaths to prevent neurologic response trauma." :
                 "Maintain surgical gantry clearing margins of at least 1.5mm to avoid collateral thermal stress."}
              </p>
            </div>
          </div>
        )}


        {/* Visual Calibration Crosshairs Indicator */}
        <div className="absolute bottom-4 right-4 bg-[#0A0B0D]/90 border border-[#1F2937] px-2.5 py-1.5 rounded-md text-[10px] font-mono text-gray-400 pointer-events-none flex flex-col gap-0.5">
          <span className="text-gray-500">GYRO-STABILIZATION STATE</span>
          <div className="flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${stabilizationActive ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
            <span className={stabilizationActive ? 'text-emerald-400' : 'text-rose-400 font-semibold'}>
              {stabilizationActive ? 'CALIBRATED & COMPENSATION LOCKED' : 'STABILIZATION BYPASS (DRIFTING)'}
            </span>
          </div>
        </div>

        {/* Selected Layer Info HUD badge */}
        <div className="absolute bottom-4 left-4 bg-[#0A0B0D]/90 border border-[#1F2937] px-2.5 py-1.5 rounded-md text-[10px] font-mono text-gray-400 pointer-events-none flex flex-col gap-0.5">
          <span className="text-gray-500">CURRENT TARGET DEPTH LAYER</span>
          <span className="text-white font-medium text-xs">
            {scenario.layers.find(l => l.id === activeLayerId)?.name || "N/A"}
          </span>
        </div>
      </div>

      {/* Manual Waypoint Trajectory Controls panel */}
      <div className="bg-[#0D0F12] p-4 border border-[#1F2937] rounded-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-mono text-gray-400 tracking-wider">WAYPOINT PLANNING MODULE</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-white">
              Trajectory Nodes: <strong className="text-emerald-400">{pathNodes.length}</strong>
            </span>
            {sutureLines.length > 0 && (
              <span className="text-xs text-gray-500">
                | Suture Loops: <strong className="text-sky-400">{sutureLines.length}</strong>
              </span>
            )}
            {bleeders.length > 0 && (
              <span className="text-xs text-rose-400 flex items-center gap-1 animate-pulse font-bold">
                | Bleeding Points: {bleeders.length}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {toolMode === 'incision_plan' && (
            <button
              id="start-trajectory-incision-btn"
              onClick={startTrajectoryIncision}
              disabled={pathNodes.length < 2 || executionIndex >= 0}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs flex items-center gap-2 transition disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shadow-md"
            >
              <Play className="w-3.5 h-3.5" />
              Execute Incision
            </button>
          )}

          <button
            id="clear-all-planning-btn"
            onClick={clearAllPlanning}
            className="px-4 py-2 rounded-lg bg-[#1F2937] hover:bg-[#2D3748] text-gray-300 border border-[#374151] font-mono text-xs flex items-center gap-2 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear Plan
          </button>
        </div>
      </div>

      {/* User instruction banner */}
      <div className="text-[10px] text-gray-500 font-mono text-center flex items-center justify-center gap-1 bg-[#0A0B0D]/50 p-2.5 border border-[#1F2937] rounded-lg">
        <HelpCircle className="w-3.5 h-3.5 text-gray-400 select-none" />
        {toolMode === 'inspect' && "Action Mode: Click individual critical structures on feed to analyze properties."}
        {toolMode === 'incision_plan' && "Action Mode: Left-click anywhere inside grid viewport to place custom sequential incision waypoints."}
        {toolMode === 'suturing' && "Action Mode: Click two separate locations sequentially to cast a suture stitch line across the incision zone."}
        {toolMode === 'laser_coagulate' && "Action Mode: Select and click near pulsing bleeding pools to heat seal & coagulate vascular flow."}
        {toolMode === 'incision_execute' && "Robotic laser incision execution is managed directly via the 'Manual planning' autopilot trigger."}
      </div>
    </div>
  );
};
