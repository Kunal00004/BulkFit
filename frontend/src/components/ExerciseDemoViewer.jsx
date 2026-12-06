import React, { useEffect, useState } from "react";
import { Play, Pause, ExternalLink, X, Loader2, Info, Sparkles, Image as ImageIcon } from "lucide-react";
import { findExerciseDemo } from "../utils/exerciseDemos";
import BandMotionVisual from "./BandMotionVisual.jsx";

export default function ExerciseDemoViewer({ exerciseName, onClose }) {
  const [demo, setDemo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [viewMode, setViewMode] = useState("motion"); // "motion" | "photo"

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFrameIdx(0);
    setPlaying(true);

    findExerciseDemo(exerciseName)
      .then((res) => {
        if (!active) return;
        setDemo(res);
        setViewMode(res?.motionType ? "motion" : "photo");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [exerciseName]);

  const hasPhotos = (demo?.images?.length || 0) > 0;
  const hasMotion = Boolean(demo?.motionType);
  const showingPhotos = viewMode === "photo" && hasPhotos;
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
          {!loading && hasMotion && hasPhotos && (
            <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setViewMode("motion")}
                className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                  viewMode === "motion"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Sparkles size={10} />
                Tube
              </button>
              <button
                type="button"
                onClick={() => setViewMode("photo")}
                className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition-colors ${
                  viewMode === "photo"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ImageIcon size={10} />
                Photo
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
          Loading visual demo...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-start">
          {/* Visual / Animated Tube Diagram Area */}
          <div
            className={`sm:col-span-2 relative rounded-xl overflow-hidden border border-slate-700 flex items-center justify-center min-h-[192px] ${
              showingPhotos ? "bg-white/95" : "bg-slate-950"
            }`}
          >
            {hasMotion && viewMode === "motion" ? (
              <BandMotionVisual motionType={demo.motionType} bandSetup={demo.bandSetup} />
            ) : activePhoto ? (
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
            ) : (
              <div className="p-4 text-center bg-slate-900 w-full h-48 flex flex-col items-center justify-center gap-2">
                <Info size={20} className="text-slate-500" />
                <p className="text-xs text-slate-400">Visual preview unavailable for this variation.</p>
              </div>
            )}
          </div>

          {/* Form Tips + YouTube Link */}
          <div className="sm:col-span-3 flex flex-col justify-between h-full space-y-3">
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