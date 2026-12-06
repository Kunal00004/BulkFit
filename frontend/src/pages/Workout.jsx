import React, { useEffect, useState, useRef, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Plus,
  Minus,
  Dumbbell,
  Trash2,
  ChevronDown,
  Check,
  Timer,
  Sparkles,
  ArrowRight,
  Moon,
  Loader2,
  PlayCircle,
  EyeOff,
  FastForward,
  CheckCircle2,
  Flame,
  Trophy,
  X,
} from "lucide-react";
import { workoutApi, aiApi } from "../api/services";
import { getCache, setCache } from "../utils/cache";
import { parsePlanExercise, normalizeExerciseName } from "../utils/exerciseDemos";
import ExerciseDemoViewer from "../components/ExerciseDemoViewer.jsx";

let rowIdCounter = 0;
const newManualRow = (reps = 10, weightKg = "") => ({ _id: rowIdCounter++, reps, weightKg });

const DEFAULT_REST_SECONDS = 90;

function formatTimer(seconds) {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // Ignore audio restrictions
  }
}

function getTodayDayIndex(weeklyPlan) {
  if (!weeklyPlan?.length) return 0;
  const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const todayName = dayNames[new Date().getDay()];
  const idx = weeklyPlan.findIndex((d) =>
    String(d.day || "").toLowerCase().startsWith(todayName.slice(0, 3))
  );
  return idx >= 0 ? idx : 0;
}

function ExerciseSelect({ exercises, selected, onSelect, disabled = false }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <label className="label-text">Exercise</label>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="input-field flex items-center justify-between text-left disabled:opacity-60"
      >
        <span className={selected ? "text-slate-100" : "text-slate-500"}>
          {selected ? `${selected.name} — ${selected.targetMuscle}` : "Select an exercise..."}
        </span>
        <ChevronDown
          size={16}
          className={`text-slate-500 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && !disabled && (
        <div className="absolute z-20 mt-2 w-full glass-card p-2 max-h-72 overflow-y-auto animate-fade-in bg-slate-800/95">
          {exercises.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                onSelect(ex);
                setOpen(false);
              }}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-emerald-500/10 transition-all duration-200 text-left"
            >
              <div>
                <p className="text-sm text-slate-200">{ex.name}</p>
                <p className="text-xs text-slate-500">{ex.targetMuscle}</p>
              </div>
              <span
                className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                  ex.difficultyLevel === "BEGINNER"
                    ? "bg-emerald-500/10 text-emerald-400"
                    : ex.difficultyLevel === "INTERMEDIATE"
                    ? "bg-amber-500/10 text-amber-400"
                    : "bg-red-500/10 text-red-400"
                }`}
              >
                {ex.difficultyLevel}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function WorkoutPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const cachedExercises = getCache("exercises");
  const cachedRecent = getCache("recent_workouts");
  const cachedToday = getCache("today_workouts");
  const cachedPlan = getCache("ai_plan");

  const [activeTab, setActiveTab] = useState("plan"); // "plan" | "quick"
  const [plan, setPlan] = useState(cachedPlan);
  const [exercises, setExercises] = useState(cachedExercises || []);
  const [recentWorkouts, setRecentWorkouts] = useState(cachedRecent || []);
  const [todayLogs, setTodayLogs] = useState(cachedToday || []);
  const [loading, setLoading] = useState(!cachedPlan && !cachedExercises);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Interactive My Plan State
  const [selectedDayIdx, setSelectedDayIdx] = useState(() => {
    if (typeof location.state?.dayIndex === "number") return location.state.dayIndex;
    return getTodayDayIndex(cachedPlan?.weeklyWorkoutPlan);
  });
  const [planSetsByEx, setPlanSetsByEx] = useState({});
  const [openDemos, setOpenDemos] = useState({});
  const [busyKey, setBusyKey] = useState(null);
  const [restTimer, setRestTimer] = useState(null);
  const resolvedExerciseIdsRef = useRef({});

  // Quick Log State
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [rows, setRows] = useState([newManualRow(), newManualRow()]);
  const [submitting, setSubmitting] = useState(false);
  const [deletingIds, setDeletingIds] = useState(() => new Set());

  // Synchronous locks to prevent rapid double-tap duplicates & 404 errors
  const submittingRef = useRef(false);
  const deletingIdsRef = useRef(new Set());
  const busyKeysRef = useRef(new Set());

  const addLogLocally = (savedLog) => {
    setTodayLogs((prev) => {
      const next = [savedLog, ...prev.filter((l) => l.id !== savedLog.id)];
      setCache("today_workouts", next);
      return next;
    });
    setRecentWorkouts((prev) => {
      const next = [savedLog, ...prev.filter((l) => l.id !== savedLog.id)].slice(0, 8);
      setCache("recent_workouts", next);
      return next;
    });
    setCache("dashboard", null);
  };

  const addLogsLocally = (savedLogs = []) => {
    if (!savedLogs.length) return;
    const addedIds = new Set(savedLogs.map((l) => l.id));
    const newestFirst = [...savedLogs].reverse();

    setTodayLogs((prev) => {
      const next = [...newestFirst, ...prev.filter((l) => !addedIds.has(l.id))];
      setCache("today_workouts", next);
      return next;
    });
    setRecentWorkouts((prev) => {
      const next = [...newestFirst, ...prev.filter((l) => !addedIds.has(l.id))].slice(0, 8);
      setCache("recent_workouts", next);
      return next;
    });
    setCache("dashboard", null);
  };

  const removeLogLocally = (logId) => {
    setTodayLogs((prev) => {
      const next = prev.filter((l) => l.id !== logId);
      setCache("today_workouts", next);
      return next;
    });
    setRecentWorkouts((prev) => {
      const next = prev.filter((l) => l.id !== logId);
      setCache("recent_workouts", next);
      return next;
    });
    setCache("dashboard", null);
  };

  const loadAll = async (forceExercises = false) => {
    const needsExercises = forceExercises || !getCache("exercises");
    const [planRes, recentRes, todayRes, exRes] = await Promise.allSettled([
      aiApi.getMyPlan(),
      workoutApi.getRecent(8),
      workoutApi.getToday(),
      needsExercises ? workoutApi.getExercises() : Promise.resolve(null),
    ]);

    if (planRes.status === "fulfilled" && planRes.value?.data) {
      const raw = planRes.value.data;
      const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      setPlan(parsed);
      setCache("ai_plan", parsed);
      if (typeof location.state?.dayIndex !== "number" && !cachedPlan) {
        setSelectedDayIdx(getTodayDayIndex(parsed.weeklyWorkoutPlan));
      }
    }

    if (recentRes.status === "fulfilled" && recentRes.value?.data) {
      setRecentWorkouts(recentRes.value.data);
      setCache("recent_workouts", recentRes.value.data);
    }

    if (todayRes.status === "fulfilled" && todayRes.value?.data) {
      setTodayLogs(todayRes.value.data);
      setCache("today_workouts", todayRes.value.data);
    }

    if (exRes.status === "fulfilled" && exRes.value?.data) {
      setExercises(exRes.value.data);
      setCache("exercises", exRes.value.data);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        if (!cachedPlan && !cachedExercises) setLoading(true);
        await loadAll();
      } catch {
        if (!cachedPlan && !cachedExercises) {
          setError("Couldn't load workout data. Please refresh.");
        }
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    exercises.forEach((ex) => {
      resolvedExerciseIdsRef.current[normalizeExerciseName(ex.name)] = ex.id;
    });
  }, [exercises]);

  const weeklyPlan = useMemo(() => plan?.weeklyWorkoutPlan || [], [plan]);
  const activeDay = weeklyPlan[selectedDayIdx] || null;
  const todayPlanIdx = useMemo(() => getTodayDayIndex(weeklyPlan), [weeklyPlan]);

  const parsedExercises = useMemo(() => {
    if (!activeDay || activeDay.restDay || !activeDay.exercises?.length) return [];
    return activeDay.exercises.map((raw, idx) => ({
      ...parsePlanExercise(raw),
      key: `${selectedDayIdx}-${idx}`,
    }));
  }, [activeDay, selectedDayIdx]);

  useEffect(() => {
    if (!parsedExercises.length) return;

    setPlanSetsByEx((prev) => {
      const next = { ...prev };

      parsedExercises.forEach((ex) => {
        const normName = normalizeExerciseName(ex.name);
        const matchingTodayLogs = [...todayLogs]
          .reverse()
          .filter((log) => normalizeExerciseName(log.exercise?.name) === normName);

        const existingRows = prev[ex.key];
        const totalRows = Math.max(ex.targetSets, existingRows?.length || 0, matchingTodayLogs.length);

        const builtRows = [];
        for (let i = 0; i < totalRows; i++) {
          const dbLog = matchingTodayLogs[i];
          const prevRow = existingRows?.[i];

          if (dbLog) {
            builtRows.push({
              weightKg: dbLog.weightKg != null ? String(dbLog.weightKg) : prevRow?.weightKg || "",
              reps: String(dbLog.reps),
              completed: true,
              logId: dbLog.id,
            });
          } else if (prevRow) {
            builtRows.push({
              ...prevRow,
              completed: false,
              logId: null,
            });
          } else {
            builtRows.push({
              weightKg: "",
              reps: String(ex.targetReps),
              completed: false,
              logId: null,
            });
          }
        }
        next[ex.key] = builtRows;
      });

      return next;
    });
  }, [parsedExercises, todayLogs]);

  useEffect(() => {
    if (!restTimer) return;
    if (restTimer.remaining <= 0) {
      playBeep();
      const timeout = setTimeout(() => setRestTimer(null), 2200);
      return () => clearTimeout(timeout);
    }

    const interval = setInterval(() => {
      setRestTimer((curr) => (curr ? { ...curr, remaining: Math.max(0, curr.remaining - 1) } : null));
    }, 1000);

    return () => clearInterval(interval);
  }, [restTimer]);

  const updatePlanRowField = (exKey, setIdx, field, value) => {
    setPlanSetsByEx((prev) => {
      const list = [...(prev[exKey] || [])];
      if (!list[setIdx]) return prev;
      list[setIdx] = { ...list[setIdx], [field]: value };
      return { ...prev, [exKey]: list };
    });
  };

  const addPlanSet = (exKey, defaultReps) => {
    setPlanSetsByEx((prev) => {
      const list = [...(prev[exKey] || [])];
      const last = list[list.length - 1];
      list.push({
        weightKg: last?.weightKg || "",
        reps: last?.reps || String(defaultReps || 12),
        completed: false,
        logId: null,
      });
      return { ...prev, [exKey]: list };
    });
  };

  const removePlanSet = (exKey, setIdx) => {
    setPlanSetsByEx((prev) => {
      const list = [...(prev[exKey] || [])];
      if (list.length <= 1 || list[setIdx]?.completed) return prev;
      list.splice(setIdx, 1);
      return { ...prev, [exKey]: list };
    });
  };

  const togglePlanSetComplete = async (ex, setIdx) => {
    const row = planSetsByEx[ex.key]?.[setIdx];
    if (!row) return;

    const actionKey = `${ex.key}-${setIdx}`;
    if (busyKeysRef.current.has(actionKey)) return;

    busyKeysRef.current.add(actionKey);
    setError("");
    setBusyKey(actionKey);

    try {
      if (row.completed && row.logId) {
        const logIdToDelete = row.logId;
        const prevToday = todayLogs;
        const prevRecent = recentWorkouts;

        // Optimistic undo (0ms UI update)
        removeLogLocally(logIdToDelete);
        if (restTimer?.exKey === ex.key && restTimer?.setIdx === setIdx) {
          setRestTimer(null);
        }

        try {
          await workoutApi.deleteLog(logIdToDelete);
        } catch (delErr) {
          if (delErr.response?.status !== 404) {
            setTodayLogs(prevToday);
            setRecentWorkouts(prevRecent);
            setCache("today_workouts", prevToday);
            setCache("recent_workouts", prevRecent);
            throw delErr;
          }
        }
        return;
      }

      const parsedReps = Number(row.reps);
      if (!parsedReps || parsedReps <= 0) {
        setError("Please enter valid reps before completing a set.");
        return;
      }

      const normName = normalizeExerciseName(ex.name);
      let exerciseId = resolvedExerciseIdsRef.current[normName];

      if (!exerciseId) {
        const { data: createdEx } = await workoutApi.findOrCreateExercise({
          name: ex.name,
          targetMuscle: activeDay?.focus || "Full Body",
          difficultyLevel: "INTERMEDIATE",
        });
        exerciseId = createdEx.id;
        resolvedExerciseIdsRef.current[normName] = exerciseId;
        setExercises((prev) => {
          const exists = prev.some((e) => e.id === createdEx.id);
          const nextList = exists ? prev : [...prev, createdEx];
          setCache("exercises", nextList);
          return nextList;
        });
      }

      const parsedWeight = row.weightKg !== "" && row.weightKg != null ? Number(row.weightKg) : null;

      const { data: savedLog } = await workoutApi.logWorkout({
        exerciseId,
        sets: 1,
        reps: parsedReps,
        weightKg: parsedWeight != null && !Number.isNaN(parsedWeight) && parsedWeight >= 0 ? parsedWeight : null,
      });

      addLogLocally(savedLog);

      setRestTimer({
        exKey: ex.key,
        setIdx,
        remaining: DEFAULT_REST_SECONDS,
        total: DEFAULT_REST_SECONDS,
      });
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't sync set. Please try again.");
    } finally {
      busyKeysRef.current.delete(actionKey);
      setBusyKey(null);
    }
  };

  // Manual Quick Log Handlers
  const addManualRow = () =>
    setRows((r) => [...r, newManualRow(r[r.length - 1]?.reps ?? 10, r[r.length - 1]?.weightKg ?? "")]);
  const removeManualRow = (id) => setRows((r) => (r.length > 1 ? r.filter((row) => row._id !== id) : r));
  const updateManualRow = (id, field, value) =>
    setRows((r) => r.map((row) => (row._id === id ? { ...row, [field]: value } : row)));

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    setError("");
    setSuccessMsg("");

    if (!selectedExercise) {
      setError("Please select an exercise first");
      return;
    }
    if (rows.some((r) => !r.reps || Number(r.reps) <= 0)) {
      setError("All rows need a valid rep count");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const payload = rows.map((r) => ({
        exerciseId: selectedExercise.id,
        sets: 1,
        reps: Number(r.reps),
        weightKg: r.weightKg !== "" && Number(r.weightKg) >= 0 ? Number(r.weightKg) : null,
      }));
      const { data: savedLogs } = await workoutApi.logWorkoutBatch(payload);
      addLogsLocally(savedLogs);
      setSuccessMsg(`Logged ${rows.length} set${rows.length > 1 ? "s" : ""} of ${selectedExercise.name}!`);
      setRows([newManualRow(), newManualRow()]);
      setSelectedExercise(null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to log workout");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleDeleteLog = async (id) => {
    if (deletingIdsRef.current.has(id)) return;

    deletingIdsRef.current.add(id);
    setDeletingIds(new Set(deletingIdsRef.current));
    setError("");

    const prevToday = todayLogs;
    const prevRecent = recentWorkouts;

    // Optimistic UI: row 0ms me hatao
    removeLogLocally(id);

    try {
      await workoutApi.deleteLog(id);
    } catch (err) {
      if (err.response?.status !== 404) {
        setTodayLogs(prevToday);
        setRecentWorkouts(prevRecent);
        setCache("today_workouts", prevToday);
        setCache("recent_workouts", prevRecent);
        setError("Failed to delete workout log. Please try again.");
      }
    } finally {
      deletingIdsRef.current.delete(id);
      setDeletingIds(new Set(deletingIdsRef.current));
    }
  };

  // Session stats
  const dayStats = useMemo(() => {
    let total = 0;
    let done = 0;
    let totalReps = 0;
    let totalVolume = 0;
    parsedExercises.forEach((ex) => {
      const list = planSetsByEx[ex.key] || [];
      total += list.length || ex.targetSets;
      list.forEach((s) => {
        if (s.completed) {
          done += 1;
          const reps = Number(s.reps) || 0;
          const wt = Number(s.weightKg) || 0;
          totalReps += reps;
          totalVolume += reps * wt;
        }
      });
    });
    return {
      total,
      done,
      totalReps,
      totalVolume: Math.round(totalVolume),
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [parsedExercises, planSetsByEx]);

  // Circular SVG Ring Geometry
  const ringSize = 74;
  const ringStroke = 6.5;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (dayStats.percent / 100) * ringCircumference;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-500 animate-pulse">
        Loading workout data...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-fade-in">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shadow-glow flex-shrink-0">
            <Dumbbell size={21} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Workout Logger</h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
              Track every rep, rest smart, and push progressive overload.
            </p>
          </div>
        </div>

        <div className="flex bg-slate-900/80 rounded-2xl p-1 border border-slate-800 w-full sm:w-auto shadow-inner">
          <button
            type="button"
            onClick={() => setActiveTab("plan")}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === "plan"
                ? "bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 shadow-glow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Sparkles size={15} />
            My Plan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("quick")}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === "quick"
                ? "bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 shadow-glow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Dumbbell size={15} />
            Quick Log
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs sm:text-sm animate-fade-in">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="text-red-400/70 hover:text-red-300 transition-colors"
            title="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* ==================== TAB 1: INTERACTIVE MY PLAN ==================== */}
      {activeTab === "plan" && (
        <div className="space-y-5">
          {!weeklyPlan.length ? (
            <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br from-slate-800/70 via-slate-900/80 to-emerald-950/40 p-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-glow">
                <Sparkles size={26} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-100">No AI Workout Plan Yet</h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto mt-1">
                  Generate your personalized 7-day split in AI Coach to unlock interactive set
                  tracking, live rest timers, and exercise demos here.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate("/coach")}
                  className="btn-primary inline-flex items-center gap-2 text-sm"
                >
                  Go to AI Coach
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("quick")}
                  className="btn-secondary text-sm"
                >
                  Use Quick Log
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mon - Sun Day Pills */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {weeklyPlan.map((day, idx) => {
                  const isSelected = idx === selectedDayIdx;
                  const isToday = idx === todayPlanIdx;
                  const shortDay = String(day.day || `Day ${idx + 1}`).slice(0, 3);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedDayIdx(idx);
                        setRestTimer(null);
                      }}
                      className={`relative px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all flex items-center gap-1.5 flex-shrink-0 ${
                        isSelected
                          ? "bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 border-emerald-300 shadow-glow scale-[1.02]"
                          : "bg-slate-900/70 text-slate-400 border-slate-800 hover:border-slate-600 hover:text-slate-100"
                      }`}
                    >
                      {shortDay}
                      {day.restDay && (
                        <Moon
                          size={12}
                          className={isSelected ? "text-slate-900" : "text-slate-500"}
                        />
                      )}
                      {isToday && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSelected ? "bg-slate-950" : "bg-emerald-400"
                          }`}
                          title="Today"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Hero Day Summary Card with Ambient Glow & Circular Ring */}
              {activeDay && (
                <div
                  className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 backdrop-blur-md shadow-xl transition-all duration-300 ${
                    dayStats.total > 0 && dayStats.done === dayStats.total
                      ? "bg-gradient-to-br from-slate-800/80 via-slate-900/85 to-emerald-950/70 border-emerald-500/50 shadow-glow"
                      : "bg-gradient-to-br from-slate-800/75 via-slate-900/85 to-teal-950/40 border-slate-700/80"
                  }`}
                >
                  <div className="pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full bg-emerald-400/15 blur-3xl" />

                  <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-50 tracking-tight">
                            {activeDay.day}
                          </h2>
                          {selectedDayIdx === todayPlanIdx && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                              Today
                            </span>
                          )}
                          {dayStats.total > 0 && dayStats.done === dayStats.total && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                              <Trophy size={12} /> Session Crushed!
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-400 mt-1">{activeDay.focus}</p>
                      </div>

                      {!activeDay.restDay && (
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="px-3 py-1.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center gap-1.5 text-xs">
                            <Dumbbell size={13} className="text-emerald-400" />
                            <span className="font-bold text-slate-100">{parsedExercises.length}</span>
                            <span className="text-slate-400">exercises</span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center gap-1.5 text-xs">
                            <CheckCircle2 size={13} className="text-emerald-400" />
                            <span className="font-bold text-slate-100">
                              {dayStats.done}/{dayStats.total}
                            </span>
                            <span className="text-slate-400">sets</span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center gap-1.5 text-xs">
                            <Flame size={13} className="text-amber-400" />
                            <span className="font-bold text-slate-100">{dayStats.totalReps}</span>
                            <span className="text-slate-400">reps</span>
                          </div>
                          {dayStats.totalVolume > 0 && (
                            <div className="px-3 py-1.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center gap-1.5 text-xs">
                              <span className="font-bold text-emerald-400">
                                {dayStats.totalVolume.toLocaleString()} kg
                              </span>
                              <span className="text-slate-400">volume</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Circular Progress Ring */}
                    {!activeDay.restDay && dayStats.total > 0 && (
                      <div className="flex items-center gap-4 self-start sm:self-center">
                        <div
                          className="relative flex-shrink-0"
                          style={{ width: ringSize, height: ringSize }}
                        >
                          <svg width={ringSize} height={ringSize} className="-rotate-90">
                            <defs>
                              <linearGradient id="workoutRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#34D399" />
                                <stop offset="100%" stopColor="#14B8A6" />
                              </linearGradient>
                            </defs>
                            <circle
                              cx={ringSize / 2}
                              cy={ringSize / 2}
                              r={ringRadius}
                              fill="none"
                              stroke="rgba(148, 163, 184, 0.15)"
                              strokeWidth={ringStroke}
                            />
                            <circle
                              cx={ringSize / 2}
                              cy={ringSize / 2}
                              r={ringRadius}
                              fill="none"
                              stroke="url(#workoutRingGrad)"
                              strokeWidth={ringStroke}
                              strokeLinecap="round"
                              strokeDasharray={ringCircumference}
                              strokeDashoffset={ringOffset}
                              className="transition-all duration-700 ease-out"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-base font-extrabold text-slate-50 leading-none">
                              {dayStats.percent}%
                            </span>
                            <span className="text-[9px] uppercase tracking-wider text-slate-400 mt-0.5">
                              done
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Rest Day State OR Exercise Cards */}
              {activeDay?.restDay || !parsedExercises.length ? (
                <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-800/50 to-slate-900/70 p-10 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                    <Moon size={26} />
                  </div>
                  <h3 className="text-base font-bold text-slate-100">Active Recovery & Rest Day</h3>
                  <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto leading-relaxed">
                    Muscles grow while you recover. Hit your calorie & protein surplus today, stay
                    hydrated, and stretch lightly.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {parsedExercises.map((ex, exIdx) => {
                    const setRows = planSetsByEx[ex.key] || [];
                    const completedCount = setRows.filter((s) => s.completed).length;
                    const cardPercent =
                      setRows.length > 0 ? Math.round((completedCount / setRows.length) * 100) : 0;
                    const allDone = setRows.length > 0 && completedCount === setRows.length;
                    const isDemoOpen = !!openDemos[ex.key];

                    return (
                      <div
                        key={ex.key}
                        className={`relative overflow-hidden rounded-2xl border backdrop-blur-md shadow-xl transition-all duration-300 ${
                          allDone
                            ? "bg-gradient-to-br from-slate-800/65 via-slate-900/80 to-emerald-950/45 border-emerald-500/45 shadow-glow"
                            : "bg-slate-800/40 border-slate-700/80 hover:border-slate-600"
                        }`}
                      >
                        {/* Top Slim Progress Strip */}
                        <div className="w-full h-1 bg-slate-900/90">
                          <div
                            className={`h-full transition-all duration-500 ${
                              allDone
                                ? "bg-gradient-to-r from-emerald-400 to-teal-300"
                                : "bg-gradient-to-r from-emerald-500 to-teal-500"
                            }`}
                            style={{ width: `${cardPercent}%` }}
                          />
                        </div>

                        <div className="p-4 sm:p-6">
                          {/* Exercise Card Header */}
                          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold flex-shrink-0 border transition-colors ${
                                  allDone
                                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                                    : "bg-slate-900/80 text-emerald-400 border-slate-700/80"
                                }`}
                              >
                                {allDone ? (
                                  <Check size={18} strokeWidth={3} />
                                ) : (
                                  String(exIdx + 1).padStart(2, "0")
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="text-base sm:text-lg font-bold text-slate-100 truncate">
                                    {ex.name}
                                  </h3>
                                  <span
                                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                                      allDone
                                        ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                                        : "bg-slate-900/80 border-slate-700 text-slate-400"
                                    }`}
                                  >
                                    {completedCount}/{setRows.length} sets
                                  </span>
                                </div>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  Target:{" "}
                                  <span className="text-slate-300 font-medium">
                                    {ex.targetSets} sets × {ex.repLabel} reps
                                  </span>
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setOpenDemos((prev) => ({ ...prev, [ex.key]: !prev[ex.key] }))
                              }
                              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all active:scale-95 ${
                                isDemoOpen
                                  ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-300"
                                  : "bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20 hover:border-emerald-400/50"
                              }`}
                            >
                              {isDemoOpen ? <EyeOff size={15} /> : <PlayCircle size={15} />}
                              {isDemoOpen ? "Hide Demo" : "Watch Demo"}
                            </button>
                          </div>

                          {/* Collapsible Inline Demo Viewer */}
                          {isDemoOpen && (
                            <ExerciseDemoViewer
                              exerciseName={ex.name}
                              onClose={() =>
                                setOpenDemos((prev) => ({ ...prev, [ex.key]: false }))
                              }
                            />
                          )}

                          {/* Table Header */}
                          <div className="grid grid-cols-12 gap-2.5 px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                            <div className="col-span-2 text-center">Set</div>
                            <div className="col-span-4 text-center">Weight (kg)</div>
                            <div className="col-span-4 text-center">Reps</div>
                            <div className="col-span-2 text-center">Log</div>
                          </div>

                          {/* Set Rows */}
                          <div className="space-y-2">
                            {setRows.map((row, sIdx) => {
                              const rowBusy = busyKey === `${ex.key}-${sIdx}`;
                              const isTimerHere =
                                restTimer && restTimer.exKey === ex.key && restTimer.setIdx === sIdx;

                              return (
                                <div key={sIdx} className="space-y-2">
                                  <div
                                    className={`group grid grid-cols-12 gap-2.5 items-center px-3 py-2 rounded-xl border transition-all duration-200 ${
                                      row.completed
                                        ? "bg-emerald-500/10 border-emerald-500/35"
                                        : "bg-slate-900/55 border-slate-800/90 hover:border-slate-700"
                                    }`}
                                  >
                                    {/* Set Badge */}
                                    <div className="col-span-2 flex items-center justify-center">
                                      <span
                                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold transition-colors ${
                                          row.completed
                                            ? "bg-emerald-500/20 text-emerald-300"
                                            : "bg-slate-800/90 text-slate-400"
                                        }`}
                                      >
                                        {sIdx + 1}
                                      </span>
                                    </div>

                                    {/* KG Input */}
                                    <div className="col-span-4 flex justify-center">
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        min={0}
                                        step="0.5"
                                        disabled={row.completed}
                                        placeholder="BW"
                                        value={row.weightKg}
                                        onChange={(e) =>
                                          updatePlanRowField(
                                            ex.key,
                                            sIdx,
                                            "weightKg",
                                            e.target.value
                                          )
                                        }
                                        className="w-full max-w-[140px] bg-slate-950/75 border border-slate-700/80 rounded-xl px-3 py-2 text-center text-sm font-semibold text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/35 focus:border-emerald-500 disabled:opacity-70 transition-all"
                                      />
                                    </div>

                                    {/* Reps Input */}
                                    <div className="col-span-4 flex justify-center">
                                      <input
                                        type="number"
                                        inputMode="numeric"
                                        min={1}
                                        disabled={row.completed}
                                        value={row.reps}
                                        onChange={(e) =>
                                          updatePlanRowField(ex.key, sIdx, "reps", e.target.value)
                                        }
                                        className="w-full max-w-[140px] bg-slate-950/75 border border-slate-700/80 rounded-xl px-3 py-2 text-center text-sm font-semibold text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/35 focus:border-emerald-500 disabled:opacity-70 transition-all"
                                      />
                                    </div>

                                    {/* Check + Subtle Hover Delete */}
                                    <div className="col-span-2 relative flex items-center justify-center">
                                      <button
                                        type="button"
                                        disabled={rowBusy}
                                        onClick={() => togglePlanSetComplete(ex, sIdx)}
                                        title={row.completed ? "Undo set" : "Complete set"}
                                        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all active:scale-90 disabled:opacity-50 ${
                                          row.completed
                                            ? "bg-emerald-500 text-slate-950 shadow-glow"
                                            : "bg-slate-800/90 hover:bg-emerald-500/20 border border-slate-700 hover:border-emerald-400/60 text-slate-400 hover:text-emerald-300"
                                        }`}
                                      >
                                        {rowBusy ? (
                                          <Loader2 size={15} className="animate-spin" />
                                        ) : (
                                          <Check size={16} strokeWidth={3} />
                                        )}
                                      </button>

                                      {!row.completed && setRows.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => removePlanSet(ex.key, sIdx)}
                                          title="Remove set"
                                          className="hidden sm:flex absolute right-0 w-6 h-6 rounded-md items-center justify-center text-slate-600 opacity-0 group-hover:opacity-100 hover:text-red-400 hover:bg-red-500/10 transition-all"
                                        >
                                          <X size={13} />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Sleek Auto Rest Timer */}
                                  {isTimerHere && (
                                    <div className="rounded-xl bg-gradient-to-r from-emerald-950/75 via-slate-950/90 to-slate-950/90 border border-emerald-500/40 px-4 py-3 animate-fade-in shadow-lg">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                                            <Timer
                                              size={15}
                                              className={restTimer.remaining > 0 ? "animate-pulse" : ""}
                                            />
                                          </div>
                                          <div>
                                            <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 leading-none">
                                              {restTimer.remaining > 0 ? "Rest Timer" : "Time's Up!"}
                                            </p>
                                            <p className="text-base font-mono font-extrabold text-emerald-400 leading-tight mt-0.5">
                                              {formatTimer(restTimer.remaining)}
                                            </p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setRestTimer((t) =>
                                                t ? { ...t, remaining: Math.max(0, t.remaining - 15) } : null
                                              )
                                            }
                                            className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
                                          >
                                            -15s
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setRestTimer((t) =>
                                                t
                                                  ? {
                                                      ...t,
                                                      remaining: t.remaining + 15,
                                                      total: Math.max(t.total, t.remaining + 15),
                                                    }
                                                  : null
                                              )
                                            }
                                            className="px-2.5 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
                                          >
                                            +15s
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setRestTimer(null)}
                                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1 transition-colors"
                                          >
                                            <FastForward size={12} />
                                            Skip
                                          </button>
                                        </div>
                                      </div>

                                      <div className="w-full h-1.5 bg-slate-800/90 rounded-full overflow-hidden mt-2.5">
                                        <div
                                          className="h-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all duration-1000 ease-linear"
                                          style={{
                                            width: `${
                                              restTimer.total > 0
                                                ? Math.round((restTimer.remaining / restTimer.total) * 100)
                                                : 0
                                            }%`,
                                          }}
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {/* Add Set Button */}
                          <button
                            type="button"
                            onClick={() => addPlanSet(ex.key, ex.targetReps)}
                            className="w-full mt-3.5 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-900/40 hover:bg-emerald-500/10 border border-dashed border-slate-700/80 hover:border-emerald-500/45 text-slate-400 hover:text-emerald-300 transition-all text-xs font-semibold"
                          >
                            <Plus size={14} />
                            Add Set
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ==================== TAB 2: QUICK LOG (MANUAL) ==================== */}
      {activeTab === "quick" && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Log form */}
          <div className="lg:col-span-2 glass-card p-5 sm:p-6 h-fit">
            <h2 className="text-sm font-semibold text-slate-100 mb-4">Log a Session</h2>

            {successMsg && (
              <div className="mb-4 px-3 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs animate-fade-in">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleManualSubmit} className="space-y-4">
              <ExerciseSelect
                exercises={exercises}
                selected={selectedExercise}
                onSelect={setSelectedExercise}
                disabled={submitting}
              />

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label-text mb-0">Sets, Weight (kg) & Reps</label>
                  <span className="text-xs text-slate-500">
                    {rows.length} set{rows.length > 1 ? "s" : ""}
                  </span>
                </div>

                <div className="space-y-2">
                  {rows.map((row, idx) => (
                    <div key={row._id} className="flex items-center gap-2 animate-fade-in">
                      <div className="w-9 h-9 rounded-lg bg-slate-800/60 border border-slate-700 flex items-center justify-center text-xs font-semibold text-slate-400 flex-shrink-0">
                        {idx + 1}
                      </div>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="0.5"
                        disabled={submitting}
                        placeholder="KG (BW)"
                        className="input-field w-24 text-center px-2"
                        value={row.weightKg}
                        onChange={(e) => updateManualRow(row._id, "weightKg", e.target.value)}
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        disabled={submitting}
                        placeholder="Reps"
                        className="input-field flex-1 text-center"
                        value={row.reps}
                        onChange={(e) => updateManualRow(row._id, "reps", e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => removeManualRow(row._id)}
                        disabled={submitting || rows.length === 1}
                        className="w-9 h-9 rounded-lg bg-slate-800/60 border border-slate-700 flex items-center justify-center text-slate-500 hover:text-red-400 hover:border-red-500/30 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed flex-shrink-0"
                      >
                        <Minus size={14} />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={addManualRow}
                  className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-slate-700 text-slate-400 hover:border-emerald-500/40 hover:text-emerald-400 transition-all duration-300 text-sm font-medium disabled:opacity-40"
                >
                  <Plus size={15} />
                  Add Set
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Dumbbell size={16} />}
                {submitting ? "Logging..." : "Log Workout"}
              </button>
            </form>
          </div>

          {/* Recent workouts */}
          <div className="lg:col-span-3 glass-card p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Dumbbell size={16} className="text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-100">Recent Sessions</h2>
            </div>

            {recentWorkouts.length ? (
              <div className="space-y-2">
                {recentWorkouts.map((log) => {
                  const isDeleting = deletingIds.has(log.id);
                  return (
                    <div
                      key={log.id}
                      className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-slate-700 transition-all duration-300"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-200">{log.exercise.name}</p>
                        <p className="text-xs text-slate-500">
                          {log.exercise.targetMuscle} · {log.logDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <p className="text-sm font-semibold text-slate-300">
                          {log.sets} × {log.reps}
                          {log.weightKg > 0 ? (
                            <span className="text-emerald-400 ml-1.5">@ {log.weightKg}kg</span>
                          ) : null}
                        </p>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => handleDeleteLog(log.id)}
                          className="text-slate-600 hover:text-red-400 transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {isDeleting ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-8 text-center">
                No workouts logged yet. Time to move!
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}