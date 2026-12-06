import React, { useEffect, useState } from "react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Weight, Target, Flame, Utensils, Dumbbell, TrendingUp, Pencil, Check, X, Loader2 } from "lucide-react";
import { dashboardApi, userApi } from "../api/services";
import { useAuth } from "../context/AuthContext.jsx";
import MetricCard from "../components/MetricCard.jsx";
import WaterIntakeCard from "../components/WaterIntakeCard.jsx";
import { getCache, setCache } from "../utils/cache";

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900/95 border border-slate-700 rounded-xl px-3 py-2 shadow-xl backdrop-blur-sm">
      <p className="text-xs text-slate-400 mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-emerald-400">{payload[0].value} kg</p>
    </div>
  );
}

function MealRow({ log }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-slate-800 last:border-0">
      <div>
        <p className="text-sm font-medium text-slate-200">{log.foodItem?.name}</p>
        <p className="text-xs text-slate-500 capitalize">
          {log.mealType?.toLowerCase()} · {log.quantityGrams}g
        </p>
      </div>
      <p className="text-sm font-semibold text-emerald-400">{Math.round(log.calories)} kcal</p>
    </div>
  );
}

function WorkoutRow({ log }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-slate-800 last:border-0">
      <div>
        <p className="text-sm font-medium text-slate-200">{log.exercise?.name}</p>
        <p className="text-xs text-slate-500">{log.exercise?.targetMuscle}</p>
      </div>
      <p className="text-sm font-semibold text-slate-300">
        {log.sets} × {log.reps}
        {log.weightKg > 0 ? (
          <span className="text-emerald-400 ml-1.5">@ {log.weightKg}kg</span>
        ) : null}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const cachedDashboard = getCache("dashboard");
  const [data, setData] = useState(cachedDashboard);
  const [loading, setLoading] = useState(!cachedDashboard);
  const [error, setError] = useState("");

  // Weight edit state
  const [editingWeight, setEditingWeight] = useState(false);
  const [weightInput, setWeightInput] = useState("");
  const [savingWeight, setSavingWeight] = useState(false);
  const [weightError, setWeightError] = useState("");

  const loadDashboard = async (showFallbackError = false) => {
    try {
      const { data: dashboard } = await dashboardApi.getDashboard();
      setData(dashboard);
      setCache("dashboard", dashboard);
    } catch (err) {
      if (showFallbackError) {
        setError("Couldn't load your dashboard. Please try refreshing.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(!cachedDashboard);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startEditingWeight = () => {
    setWeightInput(String(data?.currentWeightKg ?? ""));
    setWeightError("");
    setEditingWeight(true);
  };

  const handleSaveWeight = async (e) => {
    e.preventDefault();
    const parsed = Number(weightInput);
    if (!parsed || Number.isNaN(parsed) || parsed < 25 || parsed > 250) {
      setWeightError("Enter a valid weight (25–250 kg)");
      return;
    }

    setWeightError("");
    setSavingWeight(true);
    try {
      await userApi.updateWeight(parsed);
      setCache("diet_summary", null);
      await Promise.all([loadDashboard(false), refreshUser()]);
      setEditingWeight(false);
    } catch (err) {
      setWeightError(err.response?.data?.message || "Failed to update weight");
    } finally {
      setSavingWeight(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-slate-500 animate-pulse">Loading your progress...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-card p-6 text-red-400 text-sm">
        {error || "Couldn't load your dashboard. Please try refreshing."}
      </div>
    );
  }

  const goalStatusValue = data.todayGoalMet
    ? "Surplus Hit"
    : `${data.todayCalorieGoal > 0 ? Math.round((data.todayCaloriesConsumed / data.todayCalorieGoal) * 100) : 0}%`;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Welcome back, {user?.fullName?.split(" ")[0]}
        </h1>
        <p className="text-slate-500 text-sm mt-1">Here's your bulk progress at a glance.</p>
      </div>

      {/* Top row: 3 metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Editable Current Weight Card */}
        <div className="glass-card p-5 sm:p-6 hover:border-slate-600">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1.5">
                <p className="label-text mb-0">Current Weight</p>
                {!editingWeight && (
                  <button
                    type="button"
                    onClick={startEditingWeight}
                    title="Update current weight"
                    className="p-1 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                  >
                    <Pencil size={13} />
                  </button>
                )}
              </div>

              {editingWeight ? (
                <form onSubmit={handleSaveWeight} className="space-y-2 animate-fade-in">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.1"
                      min={25}
                      max={250}
                      autoFocus
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      className="w-24 bg-slate-900/80 border border-emerald-500/50 rounded-lg px-2.5 py-1.5 text-lg font-bold text-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                    <span className="text-sm text-slate-400 font-medium">kg</span>
                    <button
                      type="submit"
                      disabled={savingWeight}
                      title="Save weight"
                      className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors disabled:opacity-50"
                    >
                      {savingWeight ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                    </button>
                    <button
                      type="button"
                      disabled={savingWeight}
                      onClick={() => {
                        setEditingWeight(false);
                        setWeightError("");
                      }}
                      title="Cancel"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  {weightError && <p className="text-[11px] text-red-400">{weightError}</p>}
                </form>
              ) : (
                <>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold text-slate-50 tracking-tight">
                      {data.currentWeightKg}
                    </span>
                    <span className="text-sm text-slate-400 font-medium">kg</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5">
                    {data.weightToGoKg > 0 ? "+" : ""}
                    {data.weightToGoKg}kg to target
                  </p>
                </>
              )}
            </div>

            <div className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-300 bg-slate-700/40 flex-shrink-0">
              <Weight size={20} />
            </div>
          </div>
        </div>

        <MetricCard
          icon={Target}
          label="Target Weight"
          value={data.targetWeightKg}
          unit="kg"
          sublabel="Lean bulk goal"
          tone="emerald"
        />
        <MetricCard
          icon={Flame}
          label="Today's Calorie Goal"
          value={goalStatusValue}
          sublabel={`${Math.round(data.todayCaloriesConsumed)} / ${Math.round(data.todayCalorieGoal)} kcal`}
          tone={data.todayGoalMet ? "emerald" : "crimson"}
        />
      </div>

      {/* Middle row: Weight Progression Chart + Hydration Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 glass-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Weight Progression</h2>
              <p className="text-xs text-slate-500">Last 30 days</p>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-400 text-sm font-medium">
              <TrendingUp size={16} />
              Trending up
            </div>
          </div>

          <ResponsiveContainer width="100%" height={270}>
            <AreaChart data={data.weightProgression} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="weightGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: "#64748B", fontSize: 11 }}
                tickFormatter={(d) => d.slice(5)}
                axisLine={{ stroke: "#1E293B" }}
                tickLine={false}
                interval={4}
              />
              <YAxis
                tick={{ fill: "#64748B", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                domain={["dataMin - 1", "dataMax + 1"]}
              />
              <Tooltip content={<ChartTooltip />} />
              <Area
                type="monotone"
                dataKey="weightKg"
                stroke="#10B981"
                strokeWidth={2.5}
                fill="url(#weightGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <WaterIntakeCard />
      </div>

      {/* Bottom row: recent meals & workouts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-3">
            <Utensils size={16} className="text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-100">Recent Meals</h2>
          </div>
          {data.recentMeals?.length ? (
            data.recentMeals.map((log) => <MealRow key={log.id} log={log} />)
          ) : (
            <p className="text-sm text-slate-500 py-4 text-center">No meals logged yet.</p>
          )}
        </div>

        <div className="glass-card p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-3">
            <Dumbbell size={16} className="text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-100">Recent Workouts</h2>
          </div>
          {data.recentWorkouts?.length ? (
            data.recentWorkouts.map((log) => <WorkoutRow key={log.id} log={log} />)
          ) : (
            <p className="text-sm text-slate-500 py-4 text-center">No workouts logged yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}