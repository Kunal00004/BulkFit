import React, { useEffect, useState } from "react";
import { Play, Pause, ExternalLink, X, Loader2, Info, Anchor } from "lucide-react";
import { findExerciseDemo } from "../utils/exerciseDemos";

export default function ExerciseDemoViewer({ exerciseName, onClose }) {
  const [demo, setDemo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gifFailed, setGifFailed] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setGifFailed(false);
    setFrameIdx(0);

    findExerciseDemo(exerciseName)
      .then((res) => {
        if (active) setDemo(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [exerciseName]);

  const useFrameAnimation = !loading && demo && (!demo.gifUrl || gifFailed) && demo.images?.length > 1;

  useEffect(() => {
    if (!useFrameAnimation || !playing) return;
    const interval = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % demo.images.length);
    }, 900);
    return () => clearInterval(interval);
  }, [useFrameAnimation, playing, demo]);

  const activeImage =
    demo?.gifUrl && !gifFailed
      ? demo.gifUrl
      : demo?.images?.length
      ? demo.images[frameIdx % demo.images.length]
      : null;

  return (
    <div className="mb-4 rounded-xl border border-slate-700/80 bg-slate-950/75 p-4 animate-fade-in">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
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
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          title="Hide demo"
        >
          <X size={15} />
        </button>
      </div>

      {loading ? (
        <div className="h-48 rounded-xl bg-slate-900/70 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 size={20} className="animate-spin text-emerald-400" />
          Loading visual demo...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-start">
          {/* Visual / Setup Area */}
          <div
            className={`sm:col-span-2 relative rounded-xl overflow-hidden border border-slate-700 flex items-center justify-center min-h-[180px] ${
              activeImage ? "bg-white/95" : "bg-slate-900"
            }`}
          >
            {activeImage ? (
              <>
                <img
                  src={activeImage}
                  alt={exerciseName}
                  onError={() => {
                    if (demo?.gifUrl && !gifFailed) setGifFailed(true);
                  }}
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
            ) : demo?.setupGuide ? (
              <div className="p-4 w-full h-48 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30">
                <div className="flex items-center gap-2 text-emerald-400">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
                    <Anchor size={14} />
                  </div>
                  <span className="text-xs font-semibold tracking-wide uppercase">
                    {demo.setupGuide.title}
                  </span>
                </div>
                <div className="space-y-2 text-left">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">
                      {demo.setupGuide.field1Label}
                    </p>
                    <p className="text-xs font-medium text-slate-200">
                      {demo.setupGuide.field1Value}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">
                      {demo.setupGuide.field2Label}
                    </p>
                    <p className="text-xs font-medium text-slate-200">
                      {demo.setupGuide.field2Value}
                    </p>
                  </div>
                </div>
                <p className="text-[10px] text-slate-400">
                  Tap YouTube Demo for video form guide
                </p>
              </div>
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