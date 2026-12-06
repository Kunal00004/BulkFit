import React, { useEffect, useState } from "react";
import {
  Play,
  Pause,
  ExternalLink,
  X,
  Loader2,
  Info,
  Anchor,
  Sparkles,
  User,
} from "lucide-react";
import { findExerciseDemo } from "../utils/exerciseDemos";
import BandMotionVisual from "./BandMotionVisual.jsx";

export default function ExerciseDemoViewer({ exerciseName, onClose }) {
  const [demo, setDemo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gifFailed, setGifFailed] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [viewMode, setViewMode] = useState("human"); // "human" | "anchor"

  useEffect(() => {
    let active = true;
    setLoading(true);
    setGifFailed(false);
    setFrameIdx(0);
    setPlaying(true);
    setViewMode("human");

    findExerciseDemo(exerciseName)
      .then((res) => {
        if (!active) return;
        setDemo(res);
        if (!res?.gifUrl && !res?.images?.length && res?.motionType) {
          setViewMode("anchor");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [exerciseName]);

  const hasHumanGif = Boolean(demo?.gifUrl && !gifFailed);
  const hasPhotos = (demo?.images?.length || 0) > 0;
  const hasHumanVisual = hasHumanGif || hasPhotos;
  const hasAnchorGuide = Boolean(demo?.motionType);

  const showingPhotos = viewMode === "human" && !hasHumanGif && hasPhotos;
  const useFrameAnimation = !loading && showingPhotos && demo.images.length > 1;

  useEffect(() => {
    if (!useFrameAnimation || !playing) return;
    const interval = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % demo.images.length);
    }, 900);
    return () => clearInterval(interval);
  }, [useFrameAnimation, playing, demo]);

  const activePhoto = showingPhotos ? demo.images[frameIdx % demo.images.length] : null;

  return (
    <div className="mb-4 rounded-xl border border-slate-700/80 bg-slate-950/75 p-4 animate-fade-in">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-400">
            Exercise Demo
          </span>
          {demo?.primaryMuscles?.length > 0 && (
            <span className="text-[10px] capitalize px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 truncate">
              {demo.primaryMuscles.join(", ")}
            </span>
          )}
          {demo?.equipment && (
            <span className="hidden sm:inline-block text-[10px] capitalize px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
              {demo.equipment}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {!loading && hasHumanVisual && hasAnchorGuide && (
            <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setViewMode("human")}
                className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                  viewMode === "human"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <User size={10} />
                Human
              </button>
              <button
                type="button"
                onClick={() => setViewMode("anchor")}
                className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                  viewMode === "anchor"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Sparkles size={10} />
                Anchor
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            title="Hide demo"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-xl bg-slate-900/70 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 size={20} className="animate-spin text-emerald-400" />
          Loading human demo...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-start">
          {/* Visual Area */}
          <div
            className={`sm:col-span-2 relative rounded-xl overflow-hidden border border-slate-700 flex items-center justify-center min-h-[196px] ${
              viewMode === "human" && hasHumanVisual ? "bg-white" : "bg-slate-950"
            }`}
          >
            {viewMode === "human" && hasHumanGif ? (
              <>
                <img
                  src={demo.gifUrl}
                  alt={exerciseName}
                  onError={() => {
                    setGifFailed(true);
                    if (!hasPhotos && hasAnchorGuide) setViewMode("anchor");
                  }}
                  className="w-full h-48 object-contain"
                />
                {demo?.isCableMotionRef && (
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/85 text-amber-300 text-[10px] font-semibold border border-amber-500/30">
                    Same Motion · Use Tube Anchor
                  </span>
                )}
              </>
            ) : viewMode === "human" && activePhoto ? (
              <>
                <img
                  src={activePhoto}
                  alt={exerciseName}
                  className="w-full h-48 object-contain"
                />
                {useFrameAnimation && (
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-slate-900/85 text-slate-100 text-[11px] font-medium flex items-center gap-1 hover:bg-slate-900 transition-colors"
                  >
                    {playing ? <Pause size={12} /> : <Play size={12} />}
                    {playing ? "Pause" : "Play"}
                  </button>
                )}
              </>
            ) : hasAnchorGuide ? (
              <BandMotionVisual motionType={demo.motionType} bandSetup={demo.bandSetup} />
            ) : (
              <div className="p-4 text-center bg-slate-900 w-full h-48 flex flex-col items-center justify-center gap-2">
                <Info size={20} className="text-slate-500" />
                <p className="text-xs text-slate-400">Visual preview unavailable for this variation.</p>
              </div>
            )}
          </div>

          {/* Tube Setup Strip + Form Cues + YouTube */}
          <div className="sm:col-span-3 flex flex-col justify-between h-full space-y-3">
            {demo?.bandSetup && (
              <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px]">
                <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                  <Anchor size={12} />
                  {demo.bandSetup.anchor}
                </span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-300">{demo.bandSetup.attachment}</span>
              </div>
            )}

            {demo?.instructions?.length > 0 ? (
              <div>
                <p className="text-xs font-semibold text-slate-200 mb-1.5">Key Form Cues</p>
                <ol className="space-y-1.5 list-decimal list-inside text-xs text-slate-400 leading-relaxed">
                  {demo.instructions.slice(0, 3).map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">
                Control the eccentric (lowering) phase for 2–3 seconds, keep your core braced, and
                move through a full range of motion.
              </p>
            )}

            <div className="pt-1 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 truncate">
                Matched: {demo?.matchedName}
              </span>
              <a
                href={demo?.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold transition-colors flex-shrink-0"
              >
                YouTube Demo
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}