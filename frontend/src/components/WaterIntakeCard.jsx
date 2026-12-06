import React, { useEffect, useState, useRef } from "react";
import { getCache, setCache } from "../utils/cache";
import {
  Droplets,
  Plus,
  Settings,
  RotateCcw,
  Check,
  X,
  Trash2,
  ChevronDown,
  Loader2,
} from "lucide-react";
import { waterApi } from "../api/services";

const QUICK_AMOUNTS = [250, 300, 400, 500];
const TARGET_PRESETS = [2500, 3000, 3500, 4000];

function recomputeWaterSummary(prev, nextLogs, overrideGoalMl) {
  const goalMl = overrideGoalMl ?? prev?.goalMl ?? 3000;
  const totalMl = nextLogs.reduce((sum, l) => sum + (Number(l.amountMl) || 0), 0);
  const remainingMl = Math.max(0, goalMl - totalMl);
  const percentage = goalMl > 0 ? Math.min(100, Math.round((totalMl * 100) / goalMl)) : 0;

  return {
    ...prev,
    totalMl,
    goalMl,
    remainingMl,
    percentage,
    goalMet: totalMl >= goalMl,
    logs: nextLogs,
  };
}

export default function WaterIntakeCard() {
  const cachedWater = getCache("water_summary");
  const [summary, setSummary] = useState(
    cachedWater || {
      totalMl: 0,
      goalMl: 3000,
      remainingMl: 3000,
      percentage: 0,
      goalMet: false,
      logs: [],
    }
  );
  const [loading, setLoading] = useState(!cachedWater);
  const [busyAmount, setBusyAmount] = useState(null);
  const [deletingIds, setDeletingIds] = useState(() => new Set());
  const [error, setError] = useState("");

  // Synchronous locks to block rapid double-taps in 0ms
  const addingRef = useRef(false);
  const deletingIdsRef = useRef(new Set());
  const savingGoalRef = useRef(false);

  // Custom Add state
  const [showCustom, setShowCustom] = useState(false);
  const [customMl, setCustomMl] = useState("");

  // Goal Settings state
  const [showGoalEditor, setShowGoalEditor] = useState(false);
  const [goalInput, setGoalInput] = useState(() => String(cachedWater?.goalMl || 3000));
  const [savingGoal, setSavingGoal] = useState(false);

  // History toggle
  const [showLogs, setShowLogs] = useState(false);

  const loadWater = async () => {
    try {
      const { data } = await waterApi.getSummary();
      setSummary(data);
      setCache("water_summary", data);
      setGoalInput(String(data.goalMl));
    } catch {
      if (!cachedWater) {
        setError("Couldn't load hydration data.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWater();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isAnyBusy = busyAmount !== null || deletingIds.size > 0 || savingGoal;

  const handleAddWater = async (amount) => {
    if (addingRef.current || deletingIdsRef.current.size > 0) return;

    const parsed = Number(amount);
    if (!parsed || parsed < 10 || parsed > 5000) {
      setError("Enter a valid amount between 10 and 5000 ml.");
      return;
    }

    addingRef.current = true;
    setError("");
    setBusyAmount(parsed);

    const previousSummary = summary;
    const tempLog = {
      id: -Date.now(),
      amountMl: parsed,
      logDate: new Date().toISOString().slice(0, 10),
      loggedAt: new Date().toISOString(),
    };

    // Optimistic 0ms update
    const optimistic = recomputeWaterSummary(previousSummary, [
      tempLog,
      ...(previousSummary.logs || []),
    ]);
    setSummary(optimistic);
    setCache("water_summary", optimistic);
    setCustomMl("");
    setShowCustom(false);

    try {
      const { data } = await waterApi.logWater(parsed);
      setSummary(data);
      setCache("water_summary", data);
    } catch (err) {
      setSummary(previousSummary);
      setCache("water_summary", previousSummary);
      setError(err.response?.data?.message || "Failed to log water intake.");
    } finally {
      addingRef.current = false;
      setBusyAmount(null);
    }
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    if (savingGoalRef.current) return;

    const parsed = Number(goalInput);
    if (!parsed || parsed < 500 || parsed > 10000) {
      setError("Target must be between 500 ml and 10000 ml.");
      return;
    }

    savingGoalRef.current = true;
    setError("");
    setSavingGoal(true);

    const previousSummary = summary;
    const optimistic = recomputeWaterSummary(previousSummary, previousSummary.logs || [], parsed);
    setSummary(optimistic);
    setCache("water_summary", optimistic);
    setShowGoalEditor(false);

    try {
      const { data } = await waterApi.updateGoal(parsed);
      setSummary(data);
      setCache("water_summary", data);
      setGoalInput(String(data.goalMl));
    } catch (err) {
      setSummary(previousSummary);
      setCache("water_summary", previousSummary);
      setShowGoalEditor(true);
      setError(err.response?.data?.message || "Failed to update water target.");
    } finally {
      savingGoalRef.current = false;
      setSavingGoal(false);
    }
  };

  const handleDeleteLog = async (id) => {
    if (id == null || id < 0 || addingRef.current || deletingIdsRef.current.has(id)) return;

    deletingIdsRef.current.add(id);
    setDeletingIds(new Set(deletingIdsRef.current));
    setError("");

    const previousSummary = summary;
    const nextLogs = (previousSummary.logs || []).filter((l) => l.id !== id);
    const optimistic = recomputeWaterSummary(previousSummary, nextLogs);

    // Optimistic 0ms delete
    setSummary(optimistic);
    setCache("water_summary", optimistic);

    try {
      const { data } = await waterApi.deleteLog(id);
      if (deletingIdsRef.current.size === 1) {
        setSummary(data);
        setCache("water_summary", data);
      }
    } catch (err) {
      if (err.response?.status !== 404) {
        setSummary(previousSummary);
        setCache("water_summary", previousSummary);
        setError("Failed to remove water entry.");
      }
    } finally {
      deletingIdsRef.current.delete(id);
      setDeletingIds(new Set(deletingIdsRef.current));
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  // Circular Progress Ring Geometry
  const size = 96;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedPercent = Math.min(100, Math.max(0, summary.percentage || 0));
  const strokeDashoffset = circumference - (clampedPercent / 100) * circumference;

  const isGoalMet = summary.goalMet;
  const latestLog = summary.logs?.[0];
  const canUndoLatest = Boolean(latestLog && latestLog.id > 0 && !isAnyBusy);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 backdrop-blur-md shadow-xl transition-all duration-300 ${
        isGoalMet
          ? "bg-gradient-to-br from-slate-800/80 via-slate-900/80 to-emerald-950/60 border-emerald-500/40 shadow-glow"
          : "bg-gradient-to-br from-slate-800/75 via-slate-900/80 to-sky-950/60 border-sky-500/30 hover:border-sky-400/50"
      }`}
    >
      {/* Subtle Ambient Water Glow */}
      <div
        className={`pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl opacity-25 ${
          isGoalMet ? "bg-emerald-400" : "bg-sky-400"
        }`}
      />

      {/* Header */}
      <div className="relative flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              isGoalMet
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-sky-500/15 text-sky-400"
            }`}
          >
            <Droplets size={18} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-100 leading-tight">Hydration</h2>
            <p className="text-[11px] text-slate-400">
              {isGoalMet
                ? "Daily target crushed!"
                : `${summary.remainingMl.toLocaleString()} ml left today`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {latestLog && (
            <button
              type="button"
              onClick={() => handleDeleteLog(latestLog.id)}
              disabled={!canUndoLatest}
              title={`Undo last (+${latestLog.amountMl}ml)`}
              className="p-2 rounded-xl bg-slate-900/60 border border-slate-700/70 text-slate-400 hover:text-sky-300 hover:border-sky-500/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RotateCcw size={15} />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowGoalEditor((v) => !v);
              setShowCustom(false);
              setError("");
            }}
            title="Set daily water target"
            className={`p-2 rounded-xl border transition-all ${
              showGoalEditor
                ? "bg-sky-500/20 border-sky-400 text-sky-300"
                : "bg-slate-900/60 border-slate-700/70 text-slate-400 hover:text-slate-100 hover:border-slate-500"
            }`}
          >
            <Settings size={15} />
          </button>
        </div>
      </div>

      {/* Inline Target Editor (Gear Button) */}
      {showGoalEditor && (
        <form
          onSubmit={handleSaveGoal}
          className="relative mb-4 p-3.5 rounded-xl bg-slate-950/75 border border-sky-500/30 space-y-3 animate-fade-in"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-sky-300 uppercase tracking-wide">
              Daily Water Target (ml)
            </span>
            <button
              type="button"
              onClick={() => setShowGoalEditor(false)}
              className="text-slate-500 hover:text-slate-200"
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TARGET_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setGoalInput(String(preset))}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                  Number(goalInput) === preset
                    ? "bg-sky-500/20 border-sky-400 text-sky-300"
                    : "bg-slate-900/70 border-slate-700 text-slate-400 hover:text-slate-200"
                }`}
              >
                {(preset / 1000).toFixed(1)}L
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="number"
              min={500}
              max={10000}
              step={50}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="e.g. 3500"
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={savingGoal}
              className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition-all disabled:opacity-50"
            >
              {savingGoal ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              Save
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
          {error}
        </div>
      )}

      {/* Center Circular Progress Ring + Stats */}
      {loading ? (
        <div className="py-10 flex items-center justify-center text-xs text-slate-500 animate-pulse">
          Loading hydration...
        </div>
      ) : (
        <>
          <div className="relative flex items-center gap-5 my-3">
            <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
              <svg width={size} height={size} className="-rotate-90">
                <defs>
                  <linearGradient id="waterRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={isGoalMet ? "#34D399" : "#38BDF8"} />
                    <stop offset="100%" stopColor={isGoalMet ? "#10B981" : "#2563EB"} />
                  </linearGradient>
                </defs>
                {/* Track */}
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.16)"
                  strokeWidth={strokeWidth}
                />
                {/* Progress */}
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke="url(#waterRingGrad)"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>

              {/* Center Value */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-lg font-extrabold text-slate-50 leading-none">
                  {summary.totalMl}
                </span>
                <span className="text-[10px] font-medium text-slate-400 mt-0.5">ml</span>
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-slate-100">
                  {(summary.totalMl / 1000).toFixed(2)}L
                </span>
                <span className="text-xs font-medium text-slate-400">
                  / {(summary.goalMl / 1000).toFixed(1)}L ({summary.goalMl}ml)
                </span>
              </div>

              <div className="w-full h-1.5 bg-slate-900/80 rounded-full overflow-hidden border border-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-700 ease-out ${
                    isGoalMet
                      ? "bg-gradient-to-r from-emerald-400 to-teal-400"
                      : "bg-gradient-to-r from-sky-400 to-blue-500"
                  }`}
                  style={{ width: `${clampedPercent}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span
                  className={
                    isGoalMet ? "text-emerald-400 font-semibold" : "text-sky-400 font-semibold"
                  }
                >
                  {clampedPercent}% hydrated
                </span>
                <span className="text-slate-500">
                  {summary.logs?.length || 0} log{summary.logs?.length === 1 ? "" : "s"}
                </span>
              </div>
            </div>
          </div>

          {/* 4 Quick Add Buttons: 250ml, 300ml, 400ml, 500ml */}
          <div className="relative grid grid-cols-2 gap-2 mt-4">
            {QUICK_AMOUNTS.map((amount) => {
              const isAdding = busyAmount === amount;
              return (
                <button
                  key={amount}
                  type="button"
                  disabled={isAnyBusy}
                  onClick={() => handleAddWater(amount)}
                  className="py-2.5 px-3 rounded-xl bg-slate-900/75 hover:bg-sky-500/20 border border-slate-700/80 hover:border-sky-400/60 text-slate-100 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isAdding ? (
                    <Loader2 size={14} className="animate-spin text-sky-400" />
                  ) : (
                    <Plus size={14} className="text-sky-400" />
                  )}
                  {amount}ml
                </button>
              );
            })}
          </div>

          {/* + Custom Button / Inline Form */}
          {!showCustom ? (
            <button
              type="button"
              disabled={isAnyBusy}
              onClick={() => {
                setShowCustom(true);
                setShowGoalEditor(false);
                setError("");
              }}
              className="relative w-full mt-2 py-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 hover:border-sky-400/60 text-sky-300 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.99] disabled:opacity-50"
            >
              <Plus size={15} />
              Custom
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddWater(customMl);
              }}
              className="relative mt-2 flex gap-2 animate-fade-in"
            >
              <input
                type="number"
                autoFocus
                min={10}
                max={5000}
                disabled={isAnyBusy}
                placeholder="Enter ml (e.g. 600)"
                value={customMl}
                onChange={(e) => setCustomMl(e.target.value)}
                className="flex-1 bg-slate-950/80 border border-sky-500/40 rounded-xl px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                disabled={isAnyBusy || !customMl}
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition-all disabled:opacity-50"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCustom(false);
                  setCustomMl("");
                }}
                className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-400 hover:text-slate-100"
              >
                <X size={16} />
              </button>
            </form>
          )}

          {/* Expandable Today's Water Logs */}
          {summary.logs?.length > 0 && (
            <div className="relative mt-3 pt-3 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setShowLogs((v) => !v)}
                className="w-full flex items-center justify-between text-xs text-slate-400 hover:text-slate-200 transition-colors"
              >
                <span>Today's water logs ({summary.logs.length})</span>
                <ChevronDown
                  size={14}
                  className={`transition-transform duration-200 ${showLogs ? "rotate-180" : ""}`}
                />
              </button>

              {showLogs && (
                <div className="mt-2 space-y-1.5 max-h-36 overflow-y-auto pr-1 animate-fade-in">
                  {summary.logs.map((log) => {
                    const isDeleting = deletingIds.has(log.id);
                    const isTemp = log.id < 0;
                    return (
                      <div
                        key={log.id}
                        className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-950/60 border border-slate-800/80 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Droplets size={12} className="text-sky-400" />
                          <span className="font-semibold text-slate-200">+{log.amountMl} ml</span>
                          <span className="text-slate-500">{formatTime(log.loggedAt)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteLog(log.id)}
                          disabled={isDeleting || isTemp || busyAmount !== null}
                          className="text-slate-500 hover:text-red-400 p-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {isDeleting ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Trash2 size={13} />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}