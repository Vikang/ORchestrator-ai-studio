import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Settings, 
  Eye, 
  ShieldAlert, 
  Zap, 
  Cpu, 
  TrendingDown, 
  Layers, 
  Scissors, 
  CheckCircle2, 
  AlertTriangle, 
  Database, 
  Lock,
  Thermometer,
  Shield,
  Clock,
  ExternalLink,
  Sliders,
  Sparkles,
  User
} from 'lucide-react';
import { SurgicalCanvas } from './components/SurgicalCanvas';
import { TelemetryPanel } from './components/TelemetryPanel';
import { RiskAdvisor } from './components/RiskAdvisor';
import { CLINICAL_SCENARIOS, ClinicalScenario } from './data/scenarios';
import { SurgicalToolMode, VisionViewMode, PathNode, PatientVitals } from './types';
import { PhysicianPortal } from './components/PhysicianPortal';

export default function App() {
  // Portal tabs toggle and emergency arrest state
  const [activePortal, setActivePortal] = useState<'robot' | 'physician'>('robot');
  const [isEmergencyActive, setIsEmergencyActive] = useState<boolean>(false);

  // Scenario select
  const [activeScenarioId, setActiveScenarioId] = useState<string>('abdominal_wall');
  const scenario = CLINICAL_SCENARIOS.find(s => s.id === activeScenarioId) || CLINICAL_SCENARIOS[0];

  // Tool / View Mode Settings
  const [toolMode, setToolMode] = useState<SurgicalToolMode>('inspect');
  const [viewMode, setViewMode] = useState<VisionViewMode>('segmentation');
  
  // Navigation / Stabilization Autopilot settings
  const [autoNavigate, setAutoNavigate] = useState<boolean>(true);
  const [stabilizationActive, setStabilizationActive] = useState<boolean>(true);
  const [overrideActive, setOverrideActive] = useState<boolean>(false);
  const [motionJitter, setMotionJitter] = useState<number>(1.2); // 0 to 3 index scale

  // Targets / path planned
  const [pathNodes, setPathNodes] = useState<PathNode[]>([]);
  const [activeLayerId, setActiveLayerId] = useState<string>(scenario.layers[0].id);

  // Stats logs
  const [completedIncisionsCount, setCompletedIncisionsCount] = useState<number>(0);
  const [completedSuturesCount, setCompletedSuturesCount] = useState<number>(0);
  const [safetyOverrideTriggers, setSafetyOverrideTriggers] = useState<number>(0);
  const [sessionTime, setSessionTime] = useState<number>(0);

  // Sync active layer state when switching scenarios
  useEffect(() => {
    setActiveLayerId(scenario.layers[0].id);
  }, [scenario]);

  // Session clock counter
  useEffect(() => {
    const timer = setInterval(() => {
      setSessionTime(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (secs: number) => {
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const handleExecutionComplete = (suturesDelta: number) => {
    if (suturesDelta > 0) {
      setCompletedSuturesCount(prev => prev + suturesDelta);
    } else {
      setCompletedIncisionsCount(prev => prev + 1);
    }
  };

  const currentVitals: PatientVitals = {
    ...scenario.vitals,
    motionJitter
  };

  return (
    <div className="min-h-screen bg-[#0A0B0D] text-gray-300 flex flex-col antialiased font-sans">
      {/* Visual Navigation Top Header Rail */}
      <header className="bg-[#0F1115] border-b border-[#1F2937] px-6 py-4 flex items-center justify-between shrink-0 shadow-[0_4px_20px_rgba(0,0,0,0.5)] relative z-20">
        <div className="flex items-center gap-4">
          <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] animate-pulse"></div>
          <div className="flex flex-col">
            <h1 className="text-xs font-bold uppercase tracking-[0.2em] text-white flex items-center gap-2">
              AUTO-SURGEON OPERATIVE SUITE
              <span className="px-2 py-0.5 rounded border border-[#374151] text-[9px] font-mono font-normal text-gray-400 tracking-normal">
                CV-PILOT v4.95
              </span>
            </h1>
            <span className="text-[10px] font-mono text-gray-500 tracking-wider">
              AEGIS AUTONOMOUS SYSTEMS INTERFACE • COMPENSATOR RATIO 1:1
            </span>
          </div>
        </div>

        {/* Global surgical status indicators */}
        <div className="flex items-center gap-8 text-[11px] font-mono">
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-gray-500 uppercase tracking-wider">Clock</span>
            <span className="text-white font-bold flex items-center gap-1">
              <Clock className="w-3 h-3 text-cyan-400 animate-spin-slow" />
              {formatTime(sessionTime)}
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-gray-500 uppercase tracking-wider">Incision</span>
            <span className="text-emerald-400 font-bold">
              {completedIncisionsCount} Locked
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2">
            <span className="text-gray-500 uppercase tracking-wider">Sutures</span>
            <span className="text-blue-400 font-bold">
              {completedSuturesCount} Loops
            </span>
          </div>

          <div className="flex items-center gap-2 border-l border-[#1F2937] pl-4">
            <span className="text-gray-500 uppercase tracking-wider">Autonomy</span>
            <span className="text-cyan-400 font-bold flex items-center gap-1">
              <Shield className="w-3 h-3 text-cyan-400" />
              ASL-IV
            </span>
          </div>
        </div>
      </header>

      {/* Portal view switcher tabs bar */}
      <div className="bg-[#0D0F12] border-b border-[#1F2937] px-6 py-2.5 flex items-center justify-between shrink-0 font-mono text-[11px] gap-4 relative z-10">
        <div className="flex gap-2">
          <button 
            id="tab_robot_portal"
            onClick={() => setActivePortal('robot')}
            className={`px-4 py-1.5 rounded-lg border transition cursor-pointer flex items-center gap-1.5 font-bold ${
              activePortal === 'robot' 
                ? 'bg-emerald-950/40 border-emerald-550/80 border-emerald-500 text-emerald-400 font-semibold' 
                : 'bg-[#0A0B0D]/50 border-[#1F2937]/75 hover:border-gray-600 text-gray-400 hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
            AUTONOMOUS ROBOT FEED
          </button>
          <button 
            id="tab_physician_portal"
            onClick={() => setActivePortal('physician')}
            className={`px-4 py-1.5 rounded-lg border transition cursor-pointer flex items-center gap-1.5 font-bold ${
              activePortal === 'physician' 
                ? 'bg-[#0F1115] border-emerald-500 text-emerald-400 font-semibold shadow' 
                : 'bg-[#0A0B0D]/50 border-[#1F2937]/75 hover:border-gray-600 text-gray-400 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5 text-emerald-400" />
            CLINICAL PHYSICIAN PORTAL
          </button>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-gray-500 uppercase text-[9px] tracking-wider font-bold">SYSTEM THREAD:</span>
          {isEmergencyActive ? (
            <div className="flex items-center gap-1.5 text-rose-500 animate-pulse font-extrabold uppercase">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              EMERGENCY LOCK INTRA-OP
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-emerald-400 font-bold uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              AI ACTIVE SUPERVISOR ONLINE
            </div>
          )}
        </div>
      </div>

      {/* Main Administrative dashboard Grid content */}
      {activePortal === 'robot' ? (
        <main className="flex-1 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto max-w-7xl w-full mx-auto">
               {/* ========================================== */}
        {/* COLUMN 1 (4 grids): Procedure Select & Controls */}
        {/* ========================================== */}
        <section className="lg:col-span-4 flex flex-col gap-4">
          
          {/* Preset Scenario Selector card */}
          <div className="bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 flex flex-col gap-4">
            <div className="flex items-center gap-2 border-b border-[#1F2937] pb-2.5">
              <Database className="w-4 h-4 text-emerald-400" />
              <h2 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                Operative Presets Sector
              </h2>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">
                Select Anatomical Scenario
              </label>
              <div className="grid grid-cols-1 gap-2">
                {CLINICAL_SCENARIOS.map((scen) => (
                  <button
                    key={scen.id}
                    id={`scen_${scen.id}`}
                    onClick={() => setActiveScenarioId(scen.id)}
                    className={`w-full text-left px-3.5 py-3 rounded-lg border font-mono transition text-xs relative cursor-pointer flex flex-col gap-0.5 ${
                      activeScenarioId === scen.id 
                        ? 'bg-[#0A0B0D] border-emerald-500/80 text-white shadow-[0_0_12px_rgba(16,185,129,0.15)]' 
                        : 'bg-[#0A0B0D]/40 border-[#1F2937] hover:border-[#374151] text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {activeScenarioId === scen.id && (
                      <span className="absolute top-2.5 right-3 w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)] animate-pulse" />
                    )}
                    <span className="font-bold text-[11px] block text-white select-none">
                      {scen.name}
                    </span>
                    <span className="text-[9px] text-gray-500">
                      Target: {scen.procedureType}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Scenario Patient Badge */}
            <div className="bg-[#0A0B0D] p-2.5 rounded-lg border border-[#1F2937] text-[10px] font-mono flex items-center justify-between text-gray-400">
              <span className="text-gray-500">ACTIVE CUSTOM CONTEXT:</span>
              <strong className="text-white uppercase font-bold tracking-tight">
                {scenario.patientName}
              </strong>
            </div>
          </div>

          {/* Interactive Depth Layer Selector card */}
          <div className="bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 border-b border-[#1F2937] pb-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              <h2 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                Anatomical Structural Layers
              </h2>
            </div>
            
            <p className="text-[10px] font-mono text-gray-400 leading-relaxed">
              Real-time computer vision locks camera coordinates dynamically to the focused depth range.
            </p>

            <div className="flex flex-col gap-1.5 mt-1">
              {scenario.layers.map((layer) => {
                const isActive = activeLayerId === layer.id;
                return (
                  <button
                    key={layer.id}
                    id={`layer_${layer.id}`}
                    onClick={() => {
                      setActiveLayerId(layer.id);
                    }}
                    className={`w-full border p-2.5 rounded-lg text-left font-mono text-[11px] flex items-center justify-between transition cursor-pointer ${
                      isActive 
                        ? 'bg-[#0A0B0D] border-emerald-500/80 text-white font-bold shadow-[0_0_12px_rgba(16,185,129,0.1)]' 
                        : 'bg-[#0A0B0D]/30 border-[#1F2937] hover:border-[#374151] text-gray-400'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full shadow-[0_0_4px_currentColor]" style={{ backgroundColor: layer.color, color: layer.color }} />
                      <span>{layer.name}</span>
                    </div>
                    <span className="text-[9px] text-gray-500">{layer.depthRange}</span>
                  </button>
                );
              })}
            </div>

            {/* Small description text of current layer */}
            <div className="bg-[#0A0B0D]/65 p-2.5 rounded-md text-[10px] font-mono border border-[#1F2937] text-gray-500 leading-normal">
              <strong className="text-gray-400 uppercase tracking-wide">Layer properties:</strong> 
              <br />
              {scenario.layers.find(l => l.id === activeLayerId)?.description || ""} (Density: {scenario.layers.find(l => l.id === activeLayerId)?.density})
            </div>
          </div>

          {/* Real-time Movement & Gyro compensation parameters */}
          <div className="bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 flex flex-col gap-3.5">
            <div className="flex items-center gap-2 border-b border-[#1F2937] pb-2.5">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <h2 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                Autopilot &amp; Stabilization Controls
              </h2>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-gray-500 uppercase tracking-wide">Patient Displacement Jitter</span>
                <span className={motionJitter > 1.8 ? "text-amber-400 font-bold" : "text-emerald-400"}>
                  {motionJitter.toFixed(1)}x / 3.0
                </span>
              </div>
              <input
                id="motion-jitter-slider"
                type="range"
                min="0.2"
                max="3.0"
                step="0.2"
                value={motionJitter}
                onChange={(e) => setMotionJitter(parseFloat(e.target.value))}
                className="w-full h-1 bg-[#1F2937] rounded-lg appearance-none cursor-ew-resize accent-emerald-500"
              />
              <div className="flex justify-between text-[8px] font-mono text-gray-500 px-0.5">
                <span>0.2x (Sedate)</span>
                <span>3.0x (Anesthetic Drift)</span>
              </div>
            </div>

            {/* Toggles */}
            <div className="flex flex-col gap-2 mt-1 font-mono text-xs">
              {/* Toggle A: Real-time stabilization */}
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#0A0B0D] border border-[#1F2937]">
                <div className="flex flex-col">
                  <span className="text-[10px] text-white font-bold uppercase tracking-wider">Dynamic Gyro-Stabilizer</span>
                  <span className="text-[9px] text-gray-500 leading-none mt-0.5">Compensate breath/heart drift</span>
                </div>
                <button
                  id="stabilization-toggle-btn"
                  onClick={() => setStabilizationActive(!stabilizationActive)}
                  className={`w-11 h-6 rounded-full p-0.5 transition cursor-pointer flex items-center ${
                    stabilizationActive ? 'bg-emerald-500 justify-end' : 'bg-[#1F2937] justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </button>
              </div>

              {/* Toggle B: Autopilot auto navigation */}
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#0A0B0D] border border-[#1F2937]">
                <div className="flex flex-col">
                  <span className="text-[10px] text-white font-bold uppercase tracking-wider">Neural Trajectory Autopilot</span>
                  <span className="text-[9px] text-gray-500 leading-none mt-0.5">Auto-nav detour around nerves</span>
                </div>
                <button
                  id="autonav-toggle-btn"
                  onClick={() => setAutoNavigate(!autoNavigate)}
                  className={`w-11 h-6 rounded-full p-0.5 transition cursor-pointer flex items-center ${
                    autoNavigate ? 'bg-emerald-500 justify-end' : 'bg-[#1F2937] justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </button>
              </div>

              {/* Toggle C: Override active */}
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#0A0B0D] border border-[#1F2937]">
                <div className="flex flex-col">
                  <span className="text-[10px] text-white font-bold uppercase tracking-wider">Manual Overrides Bypass</span>
                  <span className="text-[9px] text-gray-500 leading-none mt-0.5">Force raw tool vector planning</span>
                </div>
                <button
                  id="override-toggle-btn"
                  onClick={() => {
                    setOverrideActive(!overrideActive);
                    if (!overrideActive) setSafetyOverrideTriggers(p => p + 1);
                  }}
                  className={`w-11 h-6 rounded-full p-0.5 transition cursor-pointer flex items-center ${
                    overrideActive ? 'bg-amber-600 justify-end' : 'bg-[#1F2937] justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ========================================== */}
        {/* ========================================== */}
        {/* COLUMN 2 (5 grids): Interactive CV Surgical Feed */}
        {/* ========================================== */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          
          {/* Main Workspace Frame panel (Feed Canvas) */}
          <div className="flex flex-col flex-1 bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 min-h-[460px] shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
            <div className="flex items-center justify-between border-b border-[#1F2937] pb-3">
              <div className="flex items-center gap-2">
                <Scissors className="w-4 h-4 text-emerald-400" />
                <h2 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
                  Robotic CV Targeting Screen
                </h2>
              </div>

              {/* Active surgical tools selector toolbar */}
              <div className="flex items-center bg-[#0A0B0D] p-1 rounded-lg border border-[#1F2937] gap-1 dev-tool-bar font-mono text-[10px]">
                <button
                  id="tool_inspect"
                  onClick={() => setToolMode('inspect')}
                  className={`px-2 py-1 rounded transition text-center cursor-pointer ${
                    toolMode === 'inspect' ? 'bg-emerald-950 text-emerald-400 font-bold border border-emerald-900/50' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  Inspect
                </button>
                <button
                  id="tool_incision_plan"
                  onClick={() => setToolMode('incision_plan')}
                  className={`px-2 py-1 rounded transition text-center cursor-pointer ${
                    toolMode === 'incision_plan' ? 'bg-emerald-950 text-emerald-400 font-bold border border-emerald-900/50' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  Plan Waypoints
                </button>
                <button
                  id="tool_suturing"
                  onClick={() => setToolMode('suturing')}
                  className={`px-2 py-1 rounded transition text-center cursor-pointer ${
                    toolMode === 'suturing' ? 'bg-emerald-950 text-emerald-400 font-bold border border-emerald-900/50' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  Stitch
                </button>
                <button
                  id="tool_laser_coagulate"
                  onClick={() => setToolMode('laser_coagulate')}
                  className={`px-2 py-1 rounded transition text-center cursor-pointer ${
                    toolMode === 'laser_coagulate' ? 'bg-rose-950 text-rose-300 font-bold border border-rose-900/40' : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  Laser Caust
                </button>
              </div>
            </div>

            {/* View selectors */}
            <div className="flex items-center justify-between py-2 text-[10px] font-mono text-gray-400">
              <span className="tracking-wider">ACTIVE CAMERA VIEW PROFILE:</span>
              <div className="flex items-center gap-2">
                {(['visible', 'infrared', 'segmentation', 'ultrasound'] as VisionViewMode[]).map((v) => (
                  <button
                    key={v}
                    id={`view_${v}`}
                    onClick={() => setViewMode(v)}
                    className={`px-2 py-0.5 border rounded uppercase transition cursor-pointer text-[9px] ${
                      viewMode === v 
                        ? 'border-emerald-500 bg-emerald-950/40 text-emerald-400 font-bold' 
                        : 'border-[#1F2937] bg-transparent text-gray-500 hover:text-gray-300'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Surgical canvas slot */}
            <div className="flex-1 mt-1 pr-0.5">
              <SurgicalCanvas
                scenario={scenario}
                toolMode={toolMode}
                viewMode={viewMode}
                autoNavigate={autoNavigate}
                stabilizationActive={stabilizationActive}
                motionJitter={motionJitter}
                pathNodes={pathNodes}
                setPathNodes={setPathNodes}
                activeLayerId={activeLayerId}
                onExecutionComplete={handleExecutionComplete}
                overrideActive={overrideActive}
                setOverrideActive={setOverrideActive}
                isEmergencyActive={isEmergencyActive}
              />
            </div>
          </div>

        </section>

        {/* ========================================== */}
        {/* COLUMN 3 (3 grids): Telemetry & Gemini AI advisor */}
        {/* ========================================== */}
        <section className="lg:col-span-3 flex flex-col gap-4">
          {/* Scroll plots graph */}
          <div className="shrink-0">
            <TelemetryPanel
              vitals={currentVitals}
              stabilizationActive={stabilizationActive}
              motionJitter={motionJitter}
            />
          </div>

          {/* AI Advisor Gemini dossier */}
          <div className="flex-1">
            <RiskAdvisor
              scenario={scenario}
              pathNodes={pathNodes}
              activeLayerId={activeLayerId}
              autoNavigate={autoNavigate}
              motionJitter={motionJitter}
            />
          </div>
        </section>

      </main>
      ) : (
        <main className="flex-1 p-5 overflow-y-auto max-w-7xl w-full mx-auto">
          <PhysicianPortal
            scenario={scenario}
            onEmergencyPanic={setIsEmergencyActive}
            isEmergencyActive={isEmergencyActive}
          />
        </main>
      )}

      {/* Safety warning ticker footer */}
      <footer className="bg-[#0A0B0D] border-t border-[#1F2937] text-[10px] font-mono text-gray-500 px-6 py-3.5 flex items-center justify-between shrink-0">
        <div className="flex gap-6 items-center">
          <span className="text-emerald-500 flex items-center gap-1.5 font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)] animate-pulse"></span>
            Neural Engine: Active
          </span>
          <span className="text-emerald-500 flex items-center gap-1.5 font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)]"></span>
            Vision Core: Stable
          </span>
          <span className="text-gray-500">NETWORK: SECURE</span>
        </div>
        <div className="flex gap-4">
          <span className="text-gray-600 hidden sm:inline">AUTONOMOUS SURGEON PLATFORM</span>
          <span className="text-gray-400 font-bold">©2142 MED-TECH SYSTEMS</span>
        </div>
      </footer>
    </div>
  );
}
