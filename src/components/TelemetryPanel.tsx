import React, { useEffect, useState, useRef } from 'react';
import { 
  Heart, 
  Wind, 
  Thermometer, 
  Gauge, 
  Activity, 
  Zap,
  CheckCircle2, 
  AlertTriangle 
} from 'lucide-react';
import { PatientVitals } from '../types';

interface TelemetryPanelProps {
  vitals: PatientVitals;
  stabilizationActive: boolean;
  motionJitter: number;
}

export const TelemetryPanel: React.FC<TelemetryPanelProps> = ({
  vitals,
  stabilizationActive,
  motionJitter,
}) => {
  // scrolling data arrays for live SVG charts
  const [ecgData, setEcgData] = useState<number[]>(Array(60).fill(0));
  const [respData, setRespData] = useState<number[]>(Array(60).fill(0));
  const [errorData, setErrorData] = useState<number[]>(Array(60).fill(10));

  // local counters
  const timeRef = useRef<number>(0);
  const ecgPhaseRef = useRef<number>(0);
  const respPhaseRef = useRef<number>(0);

  useEffect(() => {
    const interval = setInterval(() => {
      timeRef.current += 1;

      // 1. Generate live standard ECG QRS Complex
      // Periodicity depends on heart rate
      const bpmScalar = vitals.heartRate / 60; // beats per second
      ecgPhaseRef.current += (bpmScalar * 0.15); // step size
      
      let ecgVal = 0;
      const phase = ecgPhaseRef.current % (Math.PI * 2);

      // Simple modeling of P-QRS-T complex waves
      if (phase < 0.4) {
        // P-wave
        ecgVal = Math.sin((phase / 0.4) * Math.PI) * 1.5;
      } else if (phase >= 0.5 && phase < 0.6) {
        // Q-dip
        ecgVal = -1.2;
      } else if (phase >= 0.6 && phase < 0.75) {
        // R-spike
        const qrsFrac = (phase - 0.6) / 0.15;
        ecgVal = Math.sin(qrsFrac * Math.PI) * 9.5;
      } else if (phase >= 0.75 && phase < 0.85) {
        // S-dip
        ecgVal = -2.0;
      } else if (phase >= 1.0 && phase < 1.4) {
        // T-wave (extended repolarization)
        ecgVal = Math.sin(((phase - 1.0) / 0.4) * Math.PI) * 2.5;
      } else {
        // Baseline noise
        ecgVal = (Math.random() - 0.5) * 0.35;
      }

      setEcgData(prev => {
        const next = [...prev.slice(1), ecgVal];
        return next;
      });

      // 2. Generate smooth Sinusoidal Respiration Volume Wave
      const respScalar = vitals.respiratoryRate / 60;
      respPhaseRef.current += (respScalar * 0.15);
      const respVal = Math.sin(respPhaseRef.current) * 4;

      setRespData(prev => {
        const next = [...prev.slice(1), respVal];
        return next;
      });

      // 3. Generate spatial targeting tracking deviation (micrometers)
      // Affected directly by motionJitter (0 to 3) and stabilization active
      let targetError = 0;
      const nominalDrift = Math.sin(timeRef.current * 0.22) * 5 * motionJitter;
      if (stabilizationActive) {
        // Compensator limits error to minor micro-meter oscillations
        targetError = Math.abs(nominalDrift) * 0.08 + Math.random() * 2;
        targetError += 5; // offset baseline 5 micrometers
      } else {
        // Drifts heavily in full range with sudden peaks
        targetError = Math.abs(nominalDrift) * 0.85 + Math.random() * 14;
        targetError += 25 * motionJitter + 18; // offset baseline 18-93μm
      }

      setErrorData(prev => {
        const next = [...prev.slice(1), targetError];
        return next;
      });

    }, 80); // update every 80ms for responsive graph scrolling

    return () => clearInterval(interval);
  }, [vitals, stabilizationActive, motionJitter]);

  // Convert array data to SVG polyline string format (scaled for 120 x 40 canvas viewport)
  const getSvgPathStr = (data: number[], scaleY: number, offset: number, invert: boolean = false) => {
    const width = 280;
    const height = 50;
    const step = width / (data.length - 1);
    
    return data.map((val, idx) => {
      const x = idx * step;
      let y = height / 2 - val * scaleY + offset;
      if (invert) {
        y = height - (val * scaleY) + offset;
      }
      // bound bounds checks
      y = Math.max(2, Math.min(height - 2, y));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  };

  const ecgPath = getSvgPathStr(ecgData, 2.8, 4);
  const respPath = getSvgPathStr(respData, 3.8, 0);
  const errorPath = getSvgPathStr(errorData, 0.45, -2, true); // inverted visualization for depth profile

  const latestError = errorData[errorData.length - 1];
  const isErrorCritical = latestError > 42;

  return (
    <div className="flex flex-col gap-4 bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 h-full shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
      <div className="flex items-center justify-between border-b border-[#1F2937] pb-3">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-400" />
          <h2 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
            Surgical Telemetry Hub
          </h2>
        </div>
        <div className="text-[10px] bg-[#1F2937]/50 border border-[#374151] font-mono text-emerald-400 px-2.5 py-0.5 rounded uppercase tracking-wider font-semibold">
          LIVE TELEMETRY
        </div>
      </div>

      {/* Grid of basic numeric vitals readings */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Heart Rate */}
        <div className="bg-[#0A0B0D] p-2.5 rounded-lg border border-[#1F2937]/80 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">HEART RATE</span>
            <span className="text-lg font-mono font-bold text-rose-500 flex items-baseline gap-0.5">
              {vitals.heartRate}
              <span className="text-[10px] text-gray-400 font-normal">BPM</span>
            </span>
          </div>
          <Heart className={`w-5 h-5 text-rose-500 ${vitals.heartRate > 80 ? 'animate-bounce' : 'animate-pulse'}`} />
        </div>

        {/* Respiration */}
        <div className="bg-[#0A0B0D] p-2.5 rounded-lg border border-[#1F2937]/80 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">RESPIRATION</span>
            <span className="text-lg font-mono font-bold text-emerald-400 flex items-baseline gap-0.5">
              {vitals.respiratoryRate}
              <span className="text-[10px] text-gray-400 font-normal">/MIN</span>
            </span>
          </div>
          <Wind className="w-5 h-5 text-emerald-500" />
        </div>

        {/* SpO2 */}
        <div className="bg-[#0A0B0D] p-2.5 rounded-lg border border-[#1F2937]/80 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">BLOOD SpO2</span>
            <span className="text-lg font-mono font-bold text-emerald-400 flex items-baseline gap-0.5">
              {vitals.saturation}
              <span className="text-[10px] text-gray-400 font-normal">%</span>
            </span>
          </div>
          <Gauge className="w-5 h-5 text-emerald-500" />
        </div>

        {/* Core Temp */}
        <div className="bg-[#0A0B0D] p-2.5 rounded-lg border border-[#1F2937]/80 flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">BODY TEMP</span>
            <span className="text-lg font-mono font-bold text-amber-500 flex items-baseline gap-0.5">
              {vitals.temperature.toFixed(1)}
              <span className="text-[10px] text-gray-400 font-normal">°C</span>
            </span>
          </div>
          <Thermometer className="w-5 h-5 text-amber-500" />
        </div>
      </div>

      {/* Vector Line plots grids */}
      <div className="flex flex-col gap-3.5 mt-1">
        {/* Plot A: ECG scrolling vector graph */}
        <div className="bg-[#0A0B0D] border border-[#1F2937] rounded-lg p-2.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-gray-400 mb-1.5 px-0.5">
            <span className="flex items-center gap-1 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
              ECG ELECTRO-CARDIOGRAPHY TRACE [II]
            </span>
            <span className="text-gray-500">25 mm/s</span>
          </div>
          <div className="w-full h-[54px] bg-[#0A0B0D] rounded flex items-center relative overflow-hidden">
            {/* Fine medical grid overlay */}
            <div className="absolute inset-0 bg-grid-red/5 bg-cover opacity-20" style={{
              backgroundImage: `radial-gradient(ellipse at center, rgba(185, 28, 28, 0.4) 1px, transparent 1px)`,
              backgroundSize: '10px 10px'
            }} />
            <svg className="w-full h-full relative" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" viewBox="0 0 280 50">
              <polyline
                fill="none"
                stroke="#f43f5e"
                strokeWidth="1.75"
                points={ecgPath}
                className="transition-all"
              />
            </svg>
          </div>
        </div>

        {/* Plot B: Pneumography volume waves */}
        <div className="bg-[#0A0B0D] border border-[#1F2937] rounded-lg p-2.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-gray-400 mb-1.5 px-0.5">
            <span className="flex items-center gap-1 uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              RESPIRATORY TELEMETRY CURVE
            </span>
            <span className="text-gray-500">Vol: 500 mL</span>
          </div>
          <div className="w-full h-[54px] bg-[#0A0B0D] rounded flex items-center relative overflow-hidden">
            <div className="absolute inset-0 bg-grid-[#1F2937]/5 bg-cover opacity-15" style={{
              backgroundImage: `radial-gradient(ellipse at center, rgba(16, 185, 129, 0.4) 1px, transparent 1px)`,
              backgroundSize: '12px 12px'
            }} />
            <svg className="w-full h-full relative" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" viewBox="0 0 280 50">
              <polyline
                fill="none"
                stroke="#10b981"
                strokeWidth="1.5"
                points={respPath}
              />
            </svg>
          </div>
        </div>

        {/* Plot C: Tracking Dev Spatial offset (micrometers) */}
        <div className="bg-[#0A0B0D] border border-[#1F2937] rounded-lg p-2.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-gray-400 mb-1.5 px-0.5">
            <span className="flex items-center gap-1 uppercase tracking-wider">
              <span className={`w-1.5 h-1.5 rounded-full ${isErrorCritical ? 'bg-rose-500 animate-ping' : 'bg-emerald-400'}`} />
              CV TARGET SPATIAL DEV OFFSET DEVIATION [μm]
            </span>
            <span className={`font-bold ${isErrorCritical ? 'text-amber-500' : 'text-emerald-400'}`}>
              Dev: {latestError.toFixed(1)} μm
            </span>
          </div>
          <div className="w-full h-[54px] bg-[#0A0B0D] rounded flex items-center relative overflow-hidden">
            {/* Warning limit line overlay */}
            <div className="absolute top-[20px] left-0 right-0 h-px bg-rose-900 border-dashed border-rose-950/80 opacity-60 z-10" />
            
            <svg className="w-full h-full relative" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" viewBox="0 0 280 50">
              {/* Shaded boundary limit warning box under graph */}
              <polyline
                fill="none"
                stroke={isErrorCritical ? "#f59e0b" : "#10b981"}
                strokeWidth="2"
                points={errorPath}
                className="transition-colors duration-200"
              />
            </svg>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[9px] font-mono text-gray-500 px-0.5">
            <span>Critical limit threshold: 42.0 μm</span>
            <span>
              STATUS: {
                stabilizationActive 
                ? <span className="text-emerald-400 font-semibold uppercase tracking-wider">STABILIZATION IND</span> 
                : <span className="text-amber-500 font-semibold uppercase tracking-wider flex items-center gap-1"><AlertTriangle className="w-2.5 h-2.5" /> DRIFT CAUTIONS</span>
              }
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
