import React, { useEffect, useState } from "react";
import { Play, Pause, Anchor } from "lucide-react";

const lerp = (a, b, t) => a + (b - a) * t;

function AnchorDot({ x, y, label }) {
  return (
    <g>
      <circle cx={x} cy={y} r="9" fill="rgba(245, 158, 11, 0.22)" />
      <circle cx={x} cy={y} r="4.5" fill="#F59E0B" stroke="#0F172A" strokeWidth="1.5" />
      {label && (
        <text
          x={x}
          y={y < 28 ? y + 18 : y - 12}
          textAnchor={x < 55 ? "start" : x > 185 ? "end" : "middle"}
          fill="#FBBF24"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="0.4"
        >
          {label}
        </text>
      )}
    </g>
  );
}

function BandLine({ x1, y1, x2, y2 }) {
  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="rgba(16, 185, 129, 0.35)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="#10B981"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx={x2} cy={y2} r="3.6" fill="#34D399" stroke="#064E3B" strokeWidth="1.2" />
    </g>
  );
}

function JointLine({ x1, y1, x2, y2, width = 4.2, color = "#E2E8F0" }) {
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
    />
  );
}

function renderMotionScene(motionType, t) {
  switch (motionType) {
    case "high-pulldown": {
      const lEx = lerp(80, 86, t);
      const lEy = lerp(58, 98, t);
      const lHx = lerp(86, 92, t);
      const lHy = lerp(34, 74, t);
      const rEx = lerp(160, 154, t);
      const rEy = lerp(58, 98, t);
      const rHx = lerp(154, 148, t);
      const rHy = lerp(34, 74, t);

      return (
        <>
          <line x1="24" y1="14" x2="216" y2="14" stroke="#334155" strokeWidth="3" strokeDasharray="4 4" />
          <BandLine x1={120} y1={14} x2={lHx} y2={lHy} />
          <BandLine x1={120} y1={14} x2={rHx} y2={rHy} />
          <AnchorDot x={120} y={14} label="DOOR TOP" />

          {/* Kneeling body */}
          <circle cx={120} cy={62} r="10" fill="#E2E8F0" />
          <JointLine x1={102} y1={78} x2={138} y2={78} width={5} />
          <JointLine x1={120} y1={78} x2={120} y2={120} width={5.5} />
          <JointLine x1={120} y1={120} x2={104} y2={150} width={4.5} color="#94A3B8" />
          <JointLine x1={120} y1={120} x2={136} y2={150} width={4.5} color="#94A3B8" />

          {/* Arms */}
          <JointLine x1={102} y1={78} x2={lEx} y2={lEy} />
          <JointLine x1={lEx} y1={lEy} x2={lHx} y2={lHy} />
          <JointLine x1={138} y1={78} x2={rEx} y2={rEy} />
          <JointLine x1={rEx} y1={rEy} x2={rHx} y2={rHy} />
        </>
      );
    }

    case "tricep-pushdown": {
      const ex = 116;
      const ey = 92;
      const hx = lerp(146, 122, t);
      const hy = lerp(78, 126, t);

      return (
        <>
          <line x1="206" y1="12" x2="206" y2="158" stroke="#334155" strokeWidth="3" strokeDasharray="4 4" />
          <BandLine x1={206} y1={18} x2={hx} y2={hy} />
          <AnchorDot x={206} y={18} label="DOOR TOP" />

          <circle cx={104} cy={40} r="10" fill="#E2E8F0" />
          <JointLine x1={104} y1={52} x2={104} y2={106} width={5.5} />
          <JointLine x1={104} y1={106} x2={98} y2={154} width={4.5} color="#94A3B8" />
          <JointLine x1={104} y1={106} x2={116} y2={154} width={4.5} />

          {/* Pinned upper arm + moving forearm */}
          <JointLine x1={104} y1={62} x2={ex} y2={ey} />
          <JointLine x1={ex} y1={ey} x2={hx} y2={hy} />
        </>
      );
    }

    case "chest-press": {
      const ex = lerp(94, 152, t);
      const ey = lerp(74, 66, t);
      const hx = lerp(124, 186, t);
      const hy = lerp(68, 66, t);

      return (
        <>
          <line x1="34" y1="12" x2="34" y2="158" stroke="#334155" strokeWidth="3" strokeDasharray="4 4" />
          <BandLine x1={34} y1={68} x2={hx} y2={hy} />
          <AnchorDot x={34} y={68} label="CHEST HT" />

          <circle cx={124} cy={40} r="10" fill="#E2E8F0" />
          <JointLine x1={120} y1={52} x2={114} y2={106} width={5.5} />
          <JointLine x1={114} y1={106} x2={92} y2={154} width={4.5} color="#94A3B8" />
          <JointLine x1={114} y1={106} x2={138} y2={154} width={4.5} />

          <JointLine x1={118} y1={62} x2={ex} y2={ey} />
          <JointLine x1={ex} y1={ey} x2={hx} y2={hy} />
        </>
      );
    }

    case "chest-fly": {
      const lEx = lerp(74, 96, t);
      const lEy = lerp(66, 76, t);
      const lHx = lerp(48, 113, t);
      const lHy = lerp(70, 72, t);
      const rEx = lerp(166, 144, t);
      const rEy = lerp(66, 76, t);
      const rHx = lerp(192, 127, t);
      const rHy = lerp(70, 72, t);

      return (
        <>
          <BandLine x1={120} y1={62} x2={lHx} y2={lHy} />
          <BandLine x1={120} y1={62} x2={rHx} y2={rHy} />
          <AnchorDot x={120} y={62} label="BEHIND" />

          <circle cx={120} cy={38} r="10" fill="#E2E8F0" />
          <JointLine x1={102} y1={58} x2={138} y2={58} width={5} />
          <JointLine x1={120} y1={58} x2={120} y2={108} width={5.5} />
          <JointLine x1={120} y1={108} x2={106} y2={154} width={4.5} color="#94A3B8" />
          <JointLine x1={120} y1={108} x2={134} y2={154} width={4.5} />

          <JointLine x1={102} y1={58} x2={lEx} y2={lEy} />
          <JointLine x1={lEx} y1={lEy} x2={lHx} y2={lHy} />
          <JointLine x1={138} y1={58} x2={rEx} y2={rEy} />
          <JointLine x1={rEx} y1={rEy} x2={rHx} y2={rHy} />
        </>
      );
    }

    case "face-pull": {
      const ex = lerp(120, 170, t);
      const ey = lerp(58, 50, t);
      const hx = lerp(88, 134, t);
      const hy = lerp(50, 44, t);

      return (
        <>
          <line x1="34" y1="12" x2="34" y2="158" stroke="#334155" strokeWidth="3" strokeDasharray="4 4" />
          <BandLine x1={34} y1={46} x2={hx} y2={hy} />
          <AnchorDot x={34} y={46} label="EYE LEVEL" />

          <circle cx={148} cy={42} r="10" fill="#E2E8F0" />
          <JointLine x1={150} y1={54} x2={154} y2={108} width={5.5} />
          <JointLine x1={154} y1={108} x2={138} y2={154} width={4.5} />
          <JointLine x1={154} y1={108} x2={170} y2={154} width={4.5} color="#94A3B8" />

          <JointLine x1={150} y1={62} x2={ex} y2={ey} />
          <JointLine x1={ex} y1={ey} x2={hx} y2={hy} />
        </>
      );
    }

    case "seated-row": {
      const ex = lerp(122, 178, t);
      const ey = lerp(96, 102, t);
      const hx = lerp(92, 146, t);
      const hy = lerp(112, 104, t);

      return (
        <>
          <line x1="24" y1="146" x2="216" y2="146" stroke="#334155" strokeWidth="2" />
          <BandLine x1={54} y1={134} x2={hx} y2={hy} />
          <AnchorDot x={54} y={134} label="FEET / LOW" />

          <circle cx={158} cy={56} r="10" fill="#E2E8F0" />
          <JointLine x1={154} y1={68} x2={146} y2={132} width={5.5} />
          <JointLine x1={146} y1={132} x2={96} y2={122} width={4.5} color="#94A3B8" />
          <JointLine x1={96} y1={122} x2={54} y2={134} width={4.5} color="#94A3B8" />

          <JointLine x1={152} y1={76} x2={ex} y2={ey} />
          <JointLine x1={ex} y1={ey} x2={hx} y2={hy} />
        </>
      );
    }

    case "bicep-curl": {
      const ex = 122;
      const ey = 92;
      const arc = Math.sin(t * Math.PI) * 14;
      const hx = lerp(136, 138, t) + arc;
      const hy = lerp(122, 66, t);

      return (
        <>
          <line x1="24" y1="156" x2="216" y2="156" stroke="#334155" strokeWidth="2" />
          <BandLine x1={120} y1={154} x2={hx} y2={hy} />
          <AnchorDot x={120} y={154} label="UNDER FEET" />

          <circle cx={118} cy={40} r="10" fill="#E2E8F0" />
          <JointLine x1={118} y1={52} x2={118} y2={106} width={5.5} />
          <JointLine x1={118} y1={106} x2={114} y2={154} width={4.5} color="#94A3B8" />
          <JointLine x1={118} y1={106} x2={124} y2={154} width={4.5} />

          <JointLine x1={118} y1={60} x2={ex} y2={ey} />
          <JointLine x1={ex} y1={ey} x2={hx} y2={hy} />
        </>
      );
    }

    case "overhead-press": {
      const lEx = lerp(80, 94, t);
      const lEy = lerp(78, 42, t);
      const lHx = lerp(84, 100, t);
      const lHy = lerp(56, 20, t);
      const rEx = lerp(160, 146, t);
      const rEy = lerp(78, 42, t);
      const rHx = lerp(156, 140, t);
      const rHy = lerp(56, 20, t);

      return (
        <>
          <line x1="24" y1="156" x2="216" y2="156" stroke="#334155" strokeWidth="2" />
          <BandLine x1={104} y1={154} x2={lHx} y2={lHy} />
          <BandLine x1={136} y1={154} x2={rHx} y2={rHy} />
          <AnchorDot x={120} y={154} label="UNDER FEET" />

          <circle cx={120} cy={46} r="10" fill="#E2E8F0" />
          <JointLine x1={102} y1={66} x2={138} y2={66} width={5} />
          <JointLine x1={120} y1={66} x2={120} y2={112} width={5.5} />
          <JointLine x1={120} y1={112} x2={104} y2={154} width={4.5} color="#94A3B8" />
          <JointLine x1={120} y1={112} x2={136} y2={154} width={4.5} />

          <JointLine x1={102} y1={66} x2={lEx} y2={lEy} />
          <JointLine x1={lEx} y1={lEy} x2={lHx} y2={lHy} />
          <JointLine x1={138} y1={66} x2={rEx} y2={rEy} />
          <JointLine x1={rEx} y1={rEy} x2={rHx} y2={rHy} />
        </>
      );
    }

    case "lateral-raise": {
      const lEx = lerp(94, 74, t);
      const lEy = lerp(84, 62, t);
      const lHx = lerp(88, 48, t);
      const lHy = lerp(108, 62, t);
      const rEx = lerp(146, 166, t);
      const rEy = lerp(84, 62, t);
      const rHx = lerp(152, 192, t);
      const rHy = lerp(108, 62, t);

      return (
        <>
          <line x1="24" y1="156" x2="216" y2="156" stroke="#334155" strokeWidth="2" />
          <BandLine x1={104} y1={154} x2={lHx} y2={lHy} />
          <BandLine x1={136} y1={154} x2={rHx} y2={rHy} />
          <AnchorDot x={120} y={154} label="UNDER FEET" />

          <circle cx={120} cy={42} r="10" fill="#E2E8F0" />
          <JointLine x1={102} y1={62} x2={138} y2={62} width={5} />
          <JointLine x1={120} y1={62} x2={120} y2={110} width={5.5} />
          <JointLine x1={120} y1={110} x2={104} y2={154} width={4.5} color="#94A3B8" />
          <JointLine x1={120} y1={110} x2={136} y2={154} width={4.5} />

          <JointLine x1={102} y1={62} x2={lEx} y2={lEy} />
          <JointLine x1={lEx} y1={lEy} x2={lHx} y2={lHy} />
          <JointLine x1={138} y1={62} x2={rEx} y2={rEy} />
          <JointLine x1={rEx} y1={rEy} x2={rHx} y2={rHy} />
        </>
      );
    }

    case "squat": {
      const kx = lerp(126, 150, t);
      const ky = lerp(130, 128, t);
      const hipX = lerp(120, 88, t);
      const hipY = lerp(104, 128, t);
      const shX = lerp(122, 114, t);
      const shY = lerp(56, 86, t);
      const hx = shX + 12;
      const hy = shY + 6;

      return (
        <>
          <line x1="24" y1="156" x2="216" y2="156" stroke="#334155" strokeWidth="2" />
          <BandLine x1={124} y1={154} x2={hx} y2={hy} />
          <AnchorDot x={124} y={154} label="UNDER FEET" />

          <circle cx={shX + 4} cy={shY - 16} r="10" fill="#E2E8F0" />
          <JointLine x1={shX} y1={shY} x2={hipX} y2={hipY} width={5.5} />
          <JointLine x1={hipX} y1={hipY} x2={kx} y2={ky} width={4.8} />
          <JointLine x1={kx} y1={ky} x2={124} y2={154} width={4.8} />

          <JointLine x1={shX} y1={shY + 4} x2={shX + 16} y2={shY + 22} />
          <JointLine x1={shX + 16} y1={shY + 22} x2={hx} y2={hy} />
        </>
      );
    }

    case "rdl": {
      const hipX = lerp(120, 92, t);
      const hipY = lerp(102, 104, t);
      const shX = lerp(122, 154, t);
      const shY = lerp(56, 88, t);
      const hx = lerp(130, 146, t);
      const hy = lerp(104, 134, t);

      return (
        <>
          <line x1="24" y1="156" x2="216" y2="156" stroke="#334155" strokeWidth="2" />
          <BandLine x1={124} y1={154} x2={hx} y2={hy} />
          <AnchorDot x={124} y={154} label="UNDER FEET" />

          <circle cx={lerp(124, 172, t)} cy={lerp(38, 82, t)} r="10" fill="#E2E8F0" />
          <JointLine x1={shX} y1={shY} x2={hipX} y2={hipY} width={5.5} />
          <JointLine x1={hipX} y1={hipY} x2={122} y2={130} width={4.8} />
          <JointLine x1={122} y1={130} x2={124} y2={154} width={4.8} />
          <JointLine x1={shX} y1={shY + 2} x2={hx} y2={hy} />
        </>
      );
    }

    case "glute-bridge":
    default: {
      const hipY = lerp(142, 104, t);

      return (
        <>
          <line x1="24" y1="148" x2="216" y2="148" stroke="#334155" strokeWidth="2" />
          <BandLine x1={118} y1={146} x2={118} y2={hipY} />
          <AnchorDot x={118} y={146} label="HIPS" />

          <circle cx={52} cy={136} r="9.5" fill="#E2E8F0" />
          <JointLine x1={72} y1={142} x2={118} y2={hipY} width={5.5} />
          <JointLine x1={118} y1={hipY} x2={154} y2={106} width={4.8} />
          <JointLine x1={154} y1={106} x2={178} y2={144} width={4.8} />
        </>
      );
    }
  }
}

export default function BandMotionVisual({ motionType = "chest-press", bandSetup }) {
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!playing) return;
    let rafId;
    const start = performance.now();

    const tick = (now) => {
      const elapsed = (now - start) / 1000;
      const smooth = (1 - Math.cos(elapsed * 2.2)) / 2;
      setPhase(smooth);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, motionType]);

  const phaseLabel = phase > 0.65 ? "Squeeze" : phase < 0.35 ? "Start" : "Control";

  return (
    <div className="relative w-full h-48 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/35 flex flex-col justify-between p-2.5 select-none">
      {/* Top badges */}
      <div className="flex items-center justify-between gap-2 z-10">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-md truncate">
          <Anchor size={10} />
          {bandSetup?.anchor || "Tube Anchor"}
        </span>
        <span className="text-[10px] font-mono font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-md">
          {phaseLabel}
        </span>
      </div>

      {/* Animated SVG Canvas */}
      <svg viewBox="0 0 240 170" className="w-full flex-1 overflow-visible">
        {renderMotionScene(motionType, phase)}
      </svg>

      {/* Bottom setup + Play/Pause */}
      <div className="flex items-center justify-between gap-2 z-10">
        <span className="text-[10px] text-slate-400 truncate">
          {bandSetup?.attachment || "Handles / Tube"}
        </span>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-slate-100 text-[10px] font-medium flex items-center gap-1 hover:border-emerald-500/50 transition-colors"
        >
          {playing ? <Pause size={11} /> : <Play size={11} />}
          {playing ? "Pause" : "Play"}
        </button>
      </div>
    </div>
  );
}