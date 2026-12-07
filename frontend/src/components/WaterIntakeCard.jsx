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
  Bell,
  BellRing,
  Clock,
  Send,
  Sparkles,
  Dumbbell,
  Flame,
} from "lucide-react";
import { waterApi, notificationApi } from "../api/services";
import {
  isPushSupported,
  isIosSafariNotStandalone,
  subscribeDeviceToPush,
} from "../utils/pushNotifications";

const QUICK_AMOUNTS = [250, 300, 400, 500];
const TARGET_PRESETS = [2500, 3000, 3500, 4000];
const REMINDER_INTERVALS = [
  { label: "1 hr", minutes: 60 },
  { label: "1.5 hrs", minutes: 90 },
  { label: "2 hrs", minutes: 120 },
  { label: "3 hrs", minutes: 180 },
];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const DEFAULT_REMINDER = {
  enabled: false,
  intervalMinutes: 120,
  startHour: 9,
  endHour: 22,
  workoutReminderEnabled: false,
  workoutReminderHour: 18,
  calorieReminderEnabled: false,
  calorieReminderHour: 20,
  hasSubscription: false,
  pushConfigured: true,
  vapidPublicKey: "",
};

const REMINDER_TABS = [
  { id: "water", label: "Water", icon: Droplets },
  { id: "workout", label: "Workout", icon: Dumbbell },
  { id: "calorie", label: "Surplus", icon: Flame },
];

function formatHourLabel(hour) {
  const h = Number(hour) % 24;
  if (h === 0) return "12:00 AM";
  if (h < 12) return `${h}:00 AM`;
  if (h === 12) return "12:00 PM";
  return `${h - 12}:00 PM`;
}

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

function buildReminderPayload(state) {
  return {
    enabled: Boolean(state.enabled),
    intervalMinutes: Number(state.intervalMinutes) || 120,
    startHour: Number(state.startHour) ?? 9,
    endHour: Number(state.endHour) ?? 22,
    workoutReminderEnabled: Boolean(state.workoutReminderEnabled),
    workoutReminderHour: Number(state.workoutReminderHour) ?? 18,
    calorieReminderEnabled: Boolean(state.calorieReminderEnabled),
    calorieReminderHour: Number(state.calorieReminderHour) ?? 20,
  };
}

export default function WaterIntakeCard() {
  const cachedWater = getCache("water_summary");
  const cachedReminder = getCache("water_reminder");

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
  const savingReminderRef = useRef(false);

  // Custom Add state
  const [showCustom, setShowCustom] = useState(false);
  const [customMl, setCustomMl] = useState("");

  // Goal Settings state
  const [showGoalEditor, setShowGoalEditor] = useState(false);
  const [goalInput, setGoalInput] = useState(() => String(cachedWater?.goalMl || 3000));
  const [savingGoal, setSavingGoal] = useState(false);

  // Smart 3-in-1 Reminder Hub state
  const [showReminderPanel, setShowReminderPanel] = useState(false);
  const [reminderTab, setReminderTab] = useState("water");
  const [reminder, setReminder] = useState(() => ({
    ...DEFAULT_REMINDER,
    ...(cachedReminder || {}),
  }));
  const [subscribingDevice, setSubscribingDevice] = useState(false);
  const [savingReminder, setSavingReminder] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [reminderNotice, setReminderNotice] = useState("");

  // History toggle
  const [showLogs, setShowLogs] = useState(false);

  const pushSupported = isPushSupported();
  const iosNeedsInstall = isIosSafariNotStandalone();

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

  const loadReminder = async () => {
    try {
      const { data } = await notificationApi.getWaterReminder();
      const merged = { ...DEFAULT_REMINDER, ...data };
      setReminder(merged);
      setCache("water_reminder", merged);
    } catch {
      // Ignore quietly if reminders endpoint is not reachable yet
    }
  };

  useEffect(() => {
    loadWater();
    loadReminder();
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

  const toggleFieldForTab = (tab) => {
    if (tab === "workout") return "workoutReminderEnabled";
    if (tab === "calorie") return "calorieReminderEnabled";
    return "enabled";
  };

  const handleToggleTabReminder = async (tab) => {
    if (savingReminderRef.current) return;

    const field = toggleFieldForTab(tab);
    const nextVal = !reminder[field];
    const previousReminder = reminder;

    savingReminderRef.current = true;
    setError("");
    setReminderNotice("");

    const needsPermissionOrSub =
      nextVal && (!reminder.hasSubscription || Notification.permission !== "granted");

    // Optimistic 0ms flip when device already has permission/subscription
    const optimisticState = {
      ...previousReminder,
      [field]: nextVal,
      hasSubscription: nextVal ? true : previousReminder.hasSubscription,
    };

    if (!needsPermissionOrSub) {
      setReminder(optimisticState);
      setCache("water_reminder", optimisticState);
      const label = tab === "workout" ? "Workout" : tab === "calorie" ? "Surplus" : "Water";
      setReminderNotice(nextVal ? `${label} reminders active!` : `${label} reminders paused.`);
    } else {
      setSubscribingDevice(true);
    }

    setSavingReminder(true);
    try {
      if (nextVal) {
        await subscribeDeviceToPush({
          vapidPublicKey: previousReminder.vapidPublicKey,
          hasServerSubscription: previousReminder.hasSubscription,
        });
      }

      const { data } = await notificationApi.updateWaterReminder(
        buildReminderPayload(optimisticState)
      );
      const merged = { ...DEFAULT_REMINDER, ...data };
      setReminder(merged);
      setCache("water_reminder", merged);

      if (needsPermissionOrSub) {
        const label = tab === "workout" ? "Workout" : tab === "calorie" ? "Surplus" : "Water";
        setReminderNotice(`${label} reminders activated for this device!`);
      }
    } catch (err) {
      setReminder(previousReminder);
      setCache("water_reminder", previousReminder);
      setReminderNotice("");
      setError(
        err.response?.data?.message ||
          err.message ||
          "Couldn't update reminder settings."
      );
    } finally {
      savingReminderRef.current = false;
      setSubscribingDevice(false);
      setSavingReminder(false);
    }
  };

  const handleSaveReminderSchedule = async (e) => {
    e.preventDefault();
    if (savingReminderRef.current) return;

    savingReminderRef.current = true;
    setError("");

    const previousReminder = reminder;
    const anyEnabled =
      previousReminder.enabled ||
      previousReminder.workoutReminderEnabled ||
      previousReminder.calorieReminderEnabled;

    // Instant 0ms optimistic save
    setCache("water_reminder", previousReminder);
    setReminderNotice("Schedule saved!");
    setSavingReminder(true);

    try {
      if (anyEnabled && !previousReminder.hasSubscription) {
        await subscribeDeviceToPush({
          vapidPublicKey: previousReminder.vapidPublicKey,
          hasServerSubscription: previousReminder.hasSubscription,
        });
      }

      const { data } = await notificationApi.updateWaterReminder(
        buildReminderPayload(previousReminder)
      );
      const merged = { ...DEFAULT_REMINDER, ...data };
      setReminder(merged);
      setCache("water_reminder", merged);
    } catch (err) {
      setReminder(previousReminder);
      setCache("water_reminder", previousReminder);
      setReminderNotice("");
      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to save reminder schedule."
      );
    } finally {
      savingReminderRef.current = false;
      setSavingReminder(false);
    }
  };

  const handleSendTestPush = async () => {
    if (sendingTest || savingReminderRef.current) return;
    setSendingTest(true);
    setError("");
    setReminderNotice("");

    try {
      if (!reminder.hasSubscription || Notification.permission !== "granted") {
        const subRes = await subscribeDeviceToPush({
          vapidPublicKey: reminder.vapidPublicKey,
          hasServerSubscription: reminder.hasSubscription,
        });
        if (subRes && !subRes.alreadySynced) {
          const merged = { ...DEFAULT_REMINDER, ...subRes };
          setReminder(merged);
          setCache("water_reminder", merged);
        }
      }
      const { data } = await notificationApi.sendTest(reminderTab);
      setReminderNotice(data?.message || "Test notification sent! Check your device.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Couldn't send test notification."
      );
    } finally {
      setSendingTest(false);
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

  const activeAlertsCount =
    (reminder.enabled ? 1 : 0) +
    (reminder.workoutReminderEnabled ? 1 : 0) +
    (reminder.calorieReminderEnabled ? 1 : 0);
  const hasAnyActiveAlert = Boolean(activeAlertsCount > 0 && reminder.hasSubscription);

  const currentTabEnabled = Boolean(reminder[toggleFieldForTab(reminderTab)]);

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

          {/* Smart 3-in-1 Alerts Bell Button */}
          <button
            type="button"
            onClick={() => {
              setShowReminderPanel((v) => !v);
              setShowGoalEditor(false);
              setShowCustom(false);
              setError("");
              setReminderNotice("");
            }}
            title="Smart reminders (Water, Workout & Surplus)"
            className={`relative p-2 rounded-xl border transition-all ${
              showReminderPanel
                ? "bg-sky-500/20 border-sky-400 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.25)]"
                : hasAnyActiveAlert
                ? "bg-sky-500/15 border-sky-500/40 text-sky-300 hover:border-sky-400"
                : "bg-slate-900/60 border-slate-700/70 text-slate-400 hover:text-slate-100 hover:border-slate-500"
            }`}
          >
            {hasAnyActiveAlert ? <BellRing size={15} /> : <Bell size={15} />}
            {hasAnyActiveAlert && (
              <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400 border border-slate-950" />
              </span>
            )}
          </button>

          {/* Daily Goal Gear Button */}
          <button
            type="button"
            onClick={() => {
              setShowGoalEditor((v) => !v);
              setShowReminderPanel(false);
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

      {/* ==================== SMART 3-IN-1 REMINDER HUB ==================== */}
      {showReminderPanel && (
        <form
          onSubmit={handleSaveReminderSchedule}
          className="relative mb-4 p-4 rounded-2xl bg-gradient-to-br from-slate-950/95 via-slate-900/90 to-sky-950/45 border border-sky-500/35 shadow-xl space-y-3.5 animate-fade-in"
        >
          {/* Panel Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-400 flex items-center justify-center">
                <BellRing size={14} />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-100">Smart Alerts</span>
                  <span
                    className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${
                      hasAnyActiveAlert
                        ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                        : "bg-slate-800 border-slate-700 text-slate-400"
                    }`}
                  >
                    {hasAnyActiveAlert ? `${activeAlertsCount} Active` : "Off"}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Background push alerts (even when closed)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowReminderPanel(false)}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800/80 transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          {/* 3-Tab Switcher: Water | Workout | Surplus */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-950/80 border border-slate-800/90">
            {REMINDER_TABS.map(({ id, label, icon: Icon }) => {
              const isSelected = reminderTab === id;
              const tabActive = Boolean(reminder[toggleFieldForTab(id)]);
              const activeClass =
                id === "workout"
                  ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-300"
                  : id === "calorie"
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-300"
                  : "bg-sky-500/20 border-sky-400/50 text-sky-300";

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setReminderTab(id);
                    setReminderNotice("");
                    setError("");
                  }}
                  className={`relative py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border transition-all ${
                    isSelected
                      ? activeClass
                      : "border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon size={12} />
                  <span>{label}</span>
                  {tabActive && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        id === "workout"
                          ? "bg-emerald-400"
                          : id === "calorie"
                          ? "bg-amber-400"
                          : "bg-sky-400"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {iosNeedsInstall && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] leading-relaxed">
              On iPhone, add BulkFit to your <strong>Home Screen</strong> first to enable background push alerts.
            </div>
          )}

          {!pushSupported && !iosNeedsInstall && (
            <div className="px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-400 text-[11px]">
              Your browser doesn't support background Web Push. Use Chrome or the installed BulkFit app.
            </div>
          )}

          {subscribingDevice && (
            <div className="px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-[11px] flex items-center gap-2 animate-fade-in">
              <Loader2 size={13} className="animate-spin flex-shrink-0" />
              <span>Registering this device for push alerts (one-time setup)...</span>
            </div>
          )}

          {reminderNotice && !subscribingDevice && (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium flex items-center gap-1.5 animate-fade-in">
              <Sparkles size={13} className="flex-shrink-0" />
              <span>{reminderNotice}</span>
            </div>
          )}

          {/* Active Tab Toggle Row */}
          <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-900/75 border border-slate-800">
            <div>
              <p className="text-xs font-bold text-slate-100">
                {reminderTab === "water"
                  ? "Hydration Reminders"
                  : reminderTab === "workout"
                  ? "Daily Workout Reminder"
                  : "Calorie Surplus Reminder"}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {reminderTab === "water"
                  ? "Smart interval nudges during active hours"
                  : reminderTab === "workout"
                  ? "Uses your AI Coach split & skips rest days"
                  : "Evening check for remaining kcal & protein"}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={currentTabEnabled}
              disabled={subscribingDevice || !pushSupported || !reminder.pushConfigured}
              onClick={() => handleToggleTabReminder(reminderTab)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed ${
                currentTabEnabled
                  ? reminderTab === "workout"
                    ? "bg-gradient-to-r from-emerald-400 to-teal-400 shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                    : reminderTab === "calorie"
                    ? "bg-gradient-to-r from-amber-400 to-orange-500 shadow-[0_0_12px_rgba(245,158,11,0.4)]"
                    : "bg-gradient-to-r from-sky-400 to-emerald-400 shadow-[0_0_12px_rgba(56,189,248,0.4)]"
                  : "bg-slate-700"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                  currentTabEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* TAB 1: WATER SETTINGS */}
          {reminderTab === "water" && (
            <div className="space-y-3 animate-fade-in">
              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Clock size={11} className="text-sky-400" />
                  Remind Every
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {REMINDER_INTERVALS.map((opt) => {
                    const selected = Number(reminder.intervalMinutes) === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        onClick={() =>
                          setReminder((r) => ({ ...r, intervalMinutes: opt.minutes }))
                        }
                        className={`py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                          selected
                            ? "bg-sky-500/20 border-sky-400 text-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.18)]"
                            : "bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                  Active Hours (IST)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-900/85 border border-slate-800 rounded-xl px-2.5 py-1.5">
                    <span className="text-[9px] uppercase tracking-wider text-slate-500 block">
                      From
                    </span>
                    <select
                      value={reminder.startHour}
                      onChange={(e) =>
                        setReminder((r) => ({ ...r, startHour: Number(e.target.value) }))
                      }
                      className="w-full bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer mt-0.5"
                    >
                      {HOURS.map((h) => (
                        <option key={h} value={h} className="bg-slate-900 text-slate-100">
                          {formatHourLabel(h)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bg-slate-900/85 border border-slate-800 rounded-xl px-2.5 py-1.5">
                    <span className="text-[9px] uppercase tracking-wider text-slate-500 block">
                      Until
                    </span>
                    <select
                      value={reminder.endHour}
                      onChange={(e) =>
                        setReminder((r) => ({ ...r, endHour: Number(e.target.value) }))
                      }
                      className="w-full bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer mt-0.5"
                    >
                      {HOURS.map((h) => (
                        <option key={h} value={h} className="bg-slate-900 text-slate-100">
                          {formatHourLabel(h)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <p className="text-[10px] text-slate-400 leading-relaxed bg-slate-900/60 border border-slate-800/80 rounded-xl px-3 py-2">
                Auto-skips once you hit your water goal or if you just logged a glass.
              </p>
            </div>
          )}

          {/* TAB 2: WORKOUT REMINDER SETTINGS */}
          {reminderTab === "workout" && (
            <div className="space-y-3 animate-fade-in">
              <div className="bg-slate-900/85 border border-slate-800 rounded-xl px-3 py-2">
                <label className="text-[9px] uppercase tracking-wider text-emerald-400 font-semibold block">
                  Daily Workout Alert Time (IST)
                </label>
                <select
                  value={reminder.workoutReminderHour}
                  onChange={(e) =>
                    setReminder((r) => ({
                      ...r,
                      workoutReminderHour: Number(e.target.value),
                    }))
                  }
                  className="w-full bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer mt-1"
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h} className="bg-slate-900 text-slate-100">
                      {formatHourLabel(h)}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-[10px] text-slate-400 leading-relaxed bg-slate-900/60 border border-emerald-500/20 rounded-xl px-3 py-2">
                Shows today's exact AI Coach muscle split. Auto-skips on Rest Days or if you already trained today.
              </p>
            </div>
          )}

          {/* TAB 3: CALORIE / MEAL SURPLUS REMINDER SETTINGS */}
          {reminderTab === "calorie" && (
            <div className="space-y-3 animate-fade-in">
              <div className="bg-slate-900/85 border border-slate-800 rounded-xl px-3 py-2">
                <label className="text-[9px] uppercase tracking-wider text-amber-400 font-semibold block">
                  Daily Surplus Check Time (IST)
                </label>
                <select
                  value={reminder.calorieReminderHour}
                  onChange={(e) =>
                    setReminder((r) => ({
                      ...r,
                      calorieReminderHour: Number(e.target.value),
                    }))
                  }
                  className="w-full bg-transparent text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer mt-1"
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h} className="bg-slate-900 text-slate-100">
                      {formatHourLabel(h)}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-[10px] text-slate-400 leading-relaxed bg-slate-900/60 border border-amber-500/20 rounded-xl px-3 py-2">
                Checks your exact remaining calories & protein so you never sleep in a deficit. Auto-skips if surplus is already hit.
              </p>
            </div>
          )}

          {/* Action Buttons: Save Schedule + Send Tab Test */}
          <div className="flex gap-2 pt-0.5">
            <button
              type="submit"
              disabled={subscribingDevice || !pushSupported}
              className="flex-1 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-500 hover:from-sky-400 hover:to-blue-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-45"
            >
              {savingReminder && subscribingDevice ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Check size={14} />
              )}
              Save Schedule
            </button>

            <button
              type="button"
              onClick={handleSendTestPush}
              disabled={sendingTest || subscribingDevice || !pushSupported}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-sky-500/15 border border-sky-500/35 hover:border-sky-400 text-sky-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-45"
            >
              {sendingTest ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Send size={13} />
              )}
              Test
            </button>
          </div>
        </form>
      )}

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
                setShowReminderPanel(false);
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