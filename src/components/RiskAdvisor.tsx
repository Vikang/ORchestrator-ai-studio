import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, 
  Sparkles, 
  CheckCircle2, 
  HelpCircle, 
  AlertTriangle, 
  Loader2, 
  FileText,
  BookmarkCheck,
  BrainCircuit,
  MessageSquareWarning
} from 'lucide-react';
import { ClinicalScenario } from '../data/scenarios';
import { PathNode } from '../types';

interface RiskAdvisorProps {
  scenario: ClinicalScenario;
  pathNodes: PathNode[];
  activeLayerId: string;
  autoNavigate: boolean;
  motionJitter: number;
}

export const RiskAdvisor: React.FC<RiskAdvisorProps> = ({
  scenario,
  pathNodes,
  activeLayerId,
  autoNavigate,
  motionJitter,
}) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [assessmentText, setAssessmentText] = useState<string | null>(null);
  const [loadingStep, setLoadingStep] = useState<string>('');

  // Automatically clear old dossier reports when active targets or scenario changes
  useEffect(() => {
    setAssessmentText(null);
    setError(null);
  }, [scenario, activeLayerId]);

  const generateAssessment = async () => {
    setLoading(true);
    setError(null);
    setAssessmentText(null);

    const steps = [
      "Analyzing computer vision camera frames...",
      "Segmenting anatomical layers (Epidermis / Muscle)...",
      "Interrogating neural sheath coordinates...",
      "Simulating patient heartbeat motion displacement...",
      "Computing trajectory proximity offset index...",
      "Querying clinical Gemini AI surgical model..."
    ];

    let currentStep = 0;
    setLoadingStep(steps[0]);
    const stepInterval = setInterval(() => {
      currentStep++;
      if (currentStep < steps.length) {
        setLoadingStep(steps[currentStep]);
      }
    }, 900);

    try {
      const activeLayer = scenario.layers.find(l => l.id === activeLayerId);
      
      const payload = {
        patientName: scenario.patientName,
        procedureType: scenario.procedureType,
        vitals: {
          ...scenario.vitals,
          motionJitter,
        },
        activeLayer: activeLayer?.name || "Epidermis Target Set",
        criticalStructures: scenario.structures.map(s => ({
          name: s.name,
          type: s.type,
          depth: s.depth,
          importance: s.importance
        })),
        plannedPath: pathNodes.map((n, idx) => ({
          index: idx + 1,
          x: n.x,
          y: n.y,
          depth: n.depth
        })),
        autoNavigate,
      };

      const response = await fetch('/api/surgical/risk-assessment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      clearInterval(stepInterval);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed secure risk connection.");
      }

      const data = await response.json();
      setAssessmentText(data.text);
    } catch (err: any) {
      clearInterval(stepInterval);
      console.error(err);
      setError(err.message || "An unexpected network loss occurred. Confirm server and API keys are configured.");
    } finally {
      setLoading(false);
    }
  };

  // Bespoke robust micro Markdown parser for beautiful styled formatting
  const renderMarkdown = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      const trimmed = line.trim();

      // Headers ###
      if (trimmed.startsWith('###')) {
        const headerText = trimmed.replace(/^###\s+/, '');
        return (
          <h3 
            key={idx} 
            className="text-white font-mono text-xs font-bold uppercase tracking-widest mt-5 mb-2.5 pb-1 border-b border-[#1F2937] flex items-center gap-1.5"
          >
            <BookmarkCheck className="w-4 h-4 text-emerald-400" />
            {headerText}
          </h3>
        );
      }

      // Headers ##
      if (trimmed.startsWith('##')) {
        const headerText = trimmed.replace(/^##\s+/, '');
        return (
          <h2 
            key={idx} 
            className="text-white font-mono text-sm font-bold uppercase tracking-wider mt-6 mb-3 border-b border-[#1F2937] pb-1.5 flex items-center gap-2 text-emerald-300"
          >
            <BrainCircuit className="w-4 h-4 text-emerald-450" />
            {headerText}
          </h2>
        );
      }

      // Bold text inside markdown
      const renderInnerStyled = (str: string) => {
        const boldRegex = /\*\*(.*?)\*\*/g;
        const parts = [];
        let lastIndex = 0;
        let match;

        while ((match = boldRegex.exec(str)) !== null) {
          if (match.index > lastIndex) {
            parts.push(str.substring(lastIndex, match.index));
          }
          parts.push(
            <strong key={match.index} className="text-white font-semibold">
              {match[1]}
            </strong>
          );
          lastIndex = boldRegex.lastIndex;
        }

        if (lastIndex < str.length) {
          parts.push(str.substring(lastIndex));
        }

        return parts.length > 0 ? parts : str;
      };

      // Bullet points - or *
      if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
        const bulletContent = trimmed.substring(1).trim();
        return (
          <li key={idx} className="text-[11px] font-mono text-gray-300 ml-4 list-disc leading-relaxed mb-1.5">
            {renderInnerStyled(bulletContent)}
          </li>
        );
      }

      // General empty line spacer
      if (!trimmed) {
        return <div key={idx} className="h-2" />;
      }

      // Standard paragraph text
      return (
        <p key={idx} className="text-[11px] font-mono text-gray-300 leading-relaxed mb-2 px-0.5">
          {renderInnerStyled(line)}
        </p>
      );
    });
  };

  return (
    <div className="flex flex-col bg-[#0D0F12] border border-[#1F2937] rounded-xl p-4 h-full shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
      <div className="flex items-center justify-between border-b border-[#1F2937] pb-3">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-4 h-4 text-emerald-400" />
          <h2 className="text-xs font-mono font-bold text-white tracking-[0.1em] uppercase">
            Clinical Safety Advisor
          </h2>
        </div>
        <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1 font-semibold tracking-wider">
          <Sparkles className="w-3 h-3 text-emerald-400" />
          Powered by Gemini
        </div>
      </div>

      <p className="text-[11px] font-mono text-gray-400 leading-relaxed mt-3">
        Analyze planned waypoints, active depth layer structures, and movement noise index to compile a structured clinical risk assessment.
      </p>

      {/* Dynamic status overview badge */}
      <div className="mt-4 bg-[#0A0B0D] rounded-lg p-3 border border-[#1F2937] flex items-center justify-between">
        <div className="flex flex-col gap-0.5">
          <span className="text-[9px] font-mono text-gray-500 tracking-wider">AEGIS COGNITION HUB</span>
          <span className="text-[11px] font-mono font-bold text-gray-200">
            {pathNodes.length === 0 
              ? "AWAITING WAYPOINTS" 
              : `${pathNodes.length} Waypoints scheduled`
            }
          </span>
        </div>
        <button
          id="trigger-risk-assessment-btn"
          onClick={generateAssessment}
          disabled={loading || pathNodes.length === 0}
          className="px-4 py-2 bg-[#1F2937] hover:bg-[#2D3748] text-white font-mono text-[11px] font-bold uppercase tracking-[0.15em] border border-[#374151] rounded-md transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5 text-center shadow"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          )}
          Assess Risk
        </button>
      </div>

      {/* Main clinical advice terminal section */}
      <div className="flex-1 mt-4 rounded-lg bg-[#0A0B0D] border border-[#1F2937]/80 p-4 font-mono overflow-y-auto max-h-[350px] min-h-[160px] flex flex-col">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 py-10">
            <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
            <div className="flex flex-col items-center gap-1 text-center">
              <span className="text-xs text-white font-medium">COMPUTING RISK TELEMETRY</span>
              <span className="text-[10px] text-emerald-400 animate-pulse font-mono tracking-tighter">
                {loadingStep}
              </span>
            </div>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-rose-450 py-6 text-center">
            <ShieldAlert className="w-8 h-8 text-rose-500 animate-bounce" />
            <span className="text-xs font-bold uppercase tracking-wider text-rose-400">TELEMETRY DEVIATION LOST</span>
            <p className="text-[10px] max-w-[280px] text-gray-400 leading-relaxed">
              {error}
            </p>
            <button
              onClick={generateAssessment}
              className="mt-3 text-[10px] border border-rose-900/40 hover:border-rose-700 bg-rose-950/25 px-2.5 py-1 rounded text-rose-300 uppercase cursor-pointer"
            >
              Reconstruct connection
            </button>
          </div>
        ) : assessmentText ? (
          <div className="text-gray-300 text-[11px] leading-relaxed select-text pr-1">
            {renderMarkdown(assessmentText)}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-1.5 py-10 text-gray-650 text-center select-none">
            <FileText className="w-7 h-7 text-gray-700" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Risk Assessment Pending</span>
            <span className="text-[9px] max-w-[210px] leading-normal text-gray-600 description">
              Ensure waypoints are planned on the vision feed canvas, then trigger the assessment button.
            </span>
          </div>
        )}
      </div>

      {pathNodes.length > 0 && !assessmentText && !loading && (
        <span className="text-[9px] text-emerald-400/80 animate-pulse text-center mt-2.5 font-mono select-none flex items-center justify-center gap-1">
          <MessageSquareWarning className="w-3 h-3" />
          Click &apos;Assess Risk&apos; to evaluate planned trajectory for safety.
        </span>
      )}
    </div>
  );
};
