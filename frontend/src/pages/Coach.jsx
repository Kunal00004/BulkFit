import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Brain,
  Sparkles,
  Loader2,
  ChevronDown,
  Dumbbell,
  Utensils,
  Flame,
  Target,
  Moon,
  Zap,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { aiApi } from "../api/services";
import { getCache, setCache } from "../utils/cache";

const GOAL_OPTIONS = ["Lean Bulk", "Fat Loss", "Body Recomposition", "Maintenance"];
const DIET_OPTIONS = ["Non-Veg", "Veg", "Vegan", "Eggetarian"];
const WORKOUT_OPTIONS = [
  "Gym (Full Equipment)",
  "Home (Bodyweight Only - No Equipment)",
  "Home (With Dumbbells)",
  "Home (With Resistance Tubes / Bands)",
  "Home (Resistance Tubes + Dumbbells)",
];

function SelectField({ label, value, onChange, options, icon: Icon }) {
  return (
    <div>
      <label className="label-text">{label}</label>
      <div className="relative">
        {Icon && (
          <Icon
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
            size={16}
          />
        )}
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`input-field appearance-none cursor-pointer ${Icon ? "pl-10" : ""} pr-10`}
        >
          {options.map((opt) => (
            <option key={opt} value={opt} className="bg-slate-900">
              {opt}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
        />
      </div>
    </div>
  );
}

function WorkoutDayAccordion({ day, isOpen, onToggle, onStartDay }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 overflow-hidden transition-all duration-300">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-800/40 transition-all duration-300"
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
              day.restDay ? "bg-slate-700/40 text-slate-400" : "bg-emerald-500/10 text-emerald-400"
            }`}
          >
            {day.restDay ? <Moon size={16} /> : <Dumbbell size={16} />}
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-100">{day.day}</p>
            <p className="text-xs text-slate-500">{day.focus}</p>
          </div>
        </div>
        <ChevronDown
          size={16}
          className={`text-slate-500 transition-transform duration-300 flex-shrink-0 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-1 animate-fade-in space-y-3">
          {day.exercises?.length ? (
            <>
              <ul className="space-y-1.5">
                {day.exercises.map((ex, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-slate-300 pl-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                    {typeof ex === "string" ? ex : `${ex.name} - ${ex.sets}x${ex.reps}`}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={onStartDay}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors"
              >
                Track {day.day}'s Workout
                <ArrowRight size={13} />
              </button>
            </>
          ) : (
            <p className="text-sm text-slate-500">Rest and recover — let those muscles grow.</p>
          )}
        </div>
      )}
    </div>
  );
}

function MealDayAccordion({ day, isOpen, onToggle }) {
  const dayTotal = day.meals?.reduce((sum, m) => sum + (m.estimatedCalories || 0), 0) || 0;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 overflow-hidden transition-all duration-300">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-slate-800/40 transition-all duration-300"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center flex-shrink-0">
            <Utensils size={16} />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-slate-100">{day.day}</p>
            <p className="text-xs text-slate-500">~{Math.round(dayTotal)} kcal total</p>
          </div>
        </div>
        <ChevronDown
          size={16}
          className={`text-slate-500 transition-transform duration-300 flex-shrink-0 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-1 space-y-2 animate-fade-in">
          {day.meals?.map((meal, i) => (
            <div
              key={i}
              className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-lg bg-slate-950/40 border border-slate-800/60"
            >
              <div>
                <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wide mb-0.5">
                  {meal.mealType}
                </p>
                <p className="text-sm text-slate-300">{meal.description}</p>
              </div>
              {meal.estimatedCalories != null && (
                <span className="text-xs font-medium text-slate-500 flex-shrink-0 whitespace-nowrap">
                  {Math.round(meal.estimatedCalories)} kcal
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CoachPage() {
  const navigate = useNavigate();
  const cachedPlan = getCache("ai_plan");

  const [goal, setGoal] = useState(() =>
    cachedPlan?.goal && GOAL_OPTIONS.includes(cachedPlan.goal) ? cachedPlan.goal : GOAL_OPTIONS[0]
  );
  const [dietPreference, setDietPreference] = useState(() =>
    cachedPlan?.dietPreference && DIET_OPTIONS.includes(cachedPlan.dietPreference)
      ? cachedPlan.dietPreference
      : DIET_OPTIONS[0]
  );
  const [workoutStyle, setWorkoutStyle] = useState(() =>
    cachedPlan?.workoutStyle && WORKOUT_OPTIONS.includes(cachedPlan.workoutStyle)
      ? cachedPlan.workoutStyle
      : WORKOUT_OPTIONS[0]
  );

  const [plan, setPlan] = useState(cachedPlan);
  const [loadingWorkout, setLoadingWorkout] = useState(false);
  const [loadingMeal, setLoadingMeal] = useState(false);
  const [isFetching, setIsFetching] = useState(!cachedPlan);
  const [error, setError] = useState("");

  const [openWorkoutDay, setOpenWorkoutDay] = useState(0);
  const [openMealDay, setOpenMealDay] = useState(0);
  const [activeTab, setActiveTab] = useState(() =>
    !cachedPlan?.weeklyWorkoutPlan?.length && cachedPlan?.weeklyMealPlan?.length
      ? "meals"
      : "workout"
  );

  const syncPreferences = (savedPlan) => {
    if (!savedPlan) return;
    if (savedPlan.goal && GOAL_OPTIONS.includes(savedPlan.goal)) {
      setGoal(savedPlan.goal);
    }
    if (savedPlan.dietPreference && DIET_OPTIONS.includes(savedPlan.dietPreference)) {
      setDietPreference(savedPlan.dietPreference);
    }
    if (savedPlan.workoutStyle && WORKOUT_OPTIONS.includes(savedPlan.workoutStyle)) {
      setWorkoutStyle(savedPlan.workoutStyle);
    }
  };

  useEffect(() => {
    const fetchSavedPlan = async () => {
      try {
        const { data } = await aiApi.getMyPlan();
        if (data) {
          const parsedPlan = typeof data === "string" ? JSON.parse(data) : data;
          setPlan(parsedPlan);
          setCache("ai_plan", parsedPlan);
          syncPreferences(parsedPlan);
          if (!parsedPlan.weeklyWorkoutPlan?.length && parsedPlan.weeklyMealPlan?.length) {
            setActiveTab("meals");
          }
        } else {
          setPlan(null);
          setCache("ai_plan", null);
        }
      } catch {
        // Normal when no saved plan exists yet
      } finally {
        setIsFetching(false);
      }
    };
    fetchSavedPlan();
  }, []);

  const isBusy = loadingWorkout || loadingMeal || isFetching;
  const hasWorkout = (plan?.weeklyWorkoutPlan?.length || 0) > 0;
  const hasMeals = (plan?.weeklyMealPlan?.length || 0) > 0;
  const hasAnyPlan = hasWorkout || hasMeals;

  const handleDeletePlan = async () => {
    if (!window.confirm("Are you sure you want to delete your current workout & meal plans?")) return;

    setError("");
    setIsFetching(true);
    try {
      await aiApi.deleteMyPlan();
      setPlan(null);
      setCache("ai_plan", null);
      setOpenWorkoutDay(0);
      setOpenMealDay(0);
    } catch {
      setError("Failed to delete plan. Please try again.");
    } finally {
      setIsFetching(false);
    }
  };

  const handleGenerateWorkout = async () => {
    setError("");
    setLoadingWorkout(true);
    try {
      const { data } = await aiApi.generateWorkoutPlan({ goal, dietPreference, workoutStyle });
      setPlan(data);
      setCache("ai_plan", data);
      syncPreferences(data);
      setOpenWorkoutDay(0);
      setActiveTab("workout");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Couldn't generate your workout plan right now. Please try again in a moment."
      );
    } finally {
      setLoadingWorkout(false);
    }
  };

  const handleGenerateMeals = async () => {
    setError("");
    setLoadingMeal(true);
    try {
      const { data } = await aiApi.generateMealPlan({ goal, dietPreference, workoutStyle });
      setPlan(data);
      setCache("ai_plan", data);
      syncPreferences(data);
      setOpenMealDay(0);
      setActiveTab("meals");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Couldn't generate your meal plan right now. Please try again in a moment."
      );
    } finally {
      setLoadingMeal(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center flex-shrink-0">
          <Brain size={22} />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI Personal Coach</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Generate your 7-day workout split and meal plan independently—tailored to your exact gear & diet.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Intake form */}
        <div className="lg:col-span-2 glass-card p-5 sm:p-6 h-fit lg:sticky lg:top-6">
          <h2 className="text-sm font-semibold text-slate-100 mb-4">Tell us your goals</h2>

          {error && (
            <div className="mb-4 px-3 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <SelectField
              label="Primary Goal"
              value={goal}
              onChange={setGoal}
              options={GOAL_OPTIONS}
              icon={Target}
            />
            <SelectField
              label="Diet Preference"
              value={dietPreference}
              onChange={setDietPreference}
              options={DIET_OPTIONS}
              icon={Utensils}
            />
            <SelectField
              label="Workout Style"
              value={workoutStyle}
              onChange={setWorkoutStyle}
              options={WORKOUT_OPTIONS}
              icon={Dumbbell}
            />

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleGenerateWorkout}
                disabled={isBusy}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {loadingWorkout ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Dumbbell size={16} />
                )}
                {loadingWorkout ? "Building 7-day workout..." : "Generate Workout Plan"}
              </button>

              <button
                type="button"
                onClick={handleGenerateMeals}
                disabled={isBusy}
                className="w-full py-3 px-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loadingMeal ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Utensils size={16} />
                )}
                {loadingMeal ? "Building 7-day meal plan..." : "Generate Meal Plan"}
              </button>
            </div>

            {hasAnyPlan && (
              <button
                type="button"
                onClick={handleDeletePlan}
                disabled={isBusy}
                className="w-full mt-2 py-2.5 rounded-xl border border-red-500/30 text-red-400 font-semibold text-sm hover:bg-red-500/10 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <Trash2 size={16} />
                Clear Current Plan
              </button>
            )}
          </div>

          <p className="text-xs text-slate-600 mt-4 leading-relaxed">
            Generating a new workout keeps your saved meal plan intact, and vice versa. Calorie and
            protein targets automatically adapt to your selected goal.
          </p>
        </div>

        {/* Plan display area */}
        <div className="lg:col-span-3 space-y-4">
          {(loadingWorkout || loadingMeal) && hasAnyPlan && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex items-center gap-3 text-xs text-emerald-300 animate-fade-in">
              <Loader2 size={16} className="animate-spin flex-shrink-0" />
              <span>
                {loadingWorkout
                  ? "Crafting a fresh 5–6 exercise/day workout split for your equipment..."
                  : "Building your customized 7-day meal plan for your calorie & protein targets..."}
              </span>
            </div>
          )}

          {isFetching && !hasAnyPlan && (
            <div className="glass-card p-10 flex flex-col items-center justify-center text-center gap-3 animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center">
                <Brain size={26} className="text-emerald-400 animate-pulse" />
              </div>
              <p className="text-sm font-medium text-slate-200">Fetching your saved plan...</p>
              <p className="text-xs text-slate-500 max-w-xs">
                Loading your saved workout split and meal plan from the database.
              </p>
            </div>
          )}

          {(loadingWorkout || loadingMeal) && !hasAnyPlan && (
            <div className="glass-card p-10 flex flex-col items-center justify-center text-center gap-3 animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center">
                <Brain size={26} className="text-emerald-400 animate-pulse" />
              </div>
              <p className="text-sm font-medium text-slate-200">
                {loadingWorkout
                  ? "AI is crafting your 7-day workout split..."
                  : "AI is crafting your 7-day meal plan..."}
              </p>
              <p className="text-xs text-slate-500 max-w-xs">
                Analyzing your profile and building a detailed plan. This takes just a few seconds.
              </p>
            </div>
          )}

          {!isBusy && !hasAnyPlan && (
            <div className="glass-card p-10 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-800/60 flex items-center justify-center">
                <Zap size={24} className="text-slate-500" />
              </div>
              <p className="text-sm font-medium text-slate-300">No plan generated yet</p>
              <p className="text-xs text-slate-500 max-w-xs">
                Pick your goal, diet, and equipment on the left, then generate your Workout Plan
                or Meal Plan separately.
              </p>
            </div>
          )}

          {hasAnyPlan && (
            <div className="space-y-4 animate-fade-in">
              {/* Summary card */}
              <div className="glass-card p-5 sm:p-6 hover:shadow-glow">
                <div className="flex items-start gap-3 mb-4">
                  <Sparkles size={18} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-300 leading-relaxed">{plan.summary}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-900/50 border border-slate-800 px-4 py-3 flex items-center gap-3">
                    <Flame className="text-emerald-400 flex-shrink-0" size={18} />
                    <div>
                      <p className="text-lg font-bold text-slate-50">
                        {Math.round(plan.dailyCalorieTarget || 0)}
                      </p>
                      <p className="text-xs text-slate-500">kcal / day target</p>
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/50 border border-slate-800 px-4 py-3 flex items-center gap-3">
                    <Target className="text-emerald-400 flex-shrink-0" size={18} />
                    <div>
                      <p className="text-lg font-bold text-slate-50">
                        {Math.round(plan.dailyProteinTargetGrams || 0)}g
                      </p>
                      <p className="text-xs text-slate-500">protein / day target</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tab switcher */}
              <div className="flex bg-slate-900/60 rounded-xl p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveTab("workout")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                    activeTab === "workout" ? "bg-emerald-500 text-slate-900" : "text-slate-400"
                  }`}
                >
                  <Dumbbell size={15} />
                  Workout Split
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("meals")}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                    activeTab === "meals" ? "bg-emerald-500 text-slate-900" : "text-slate-400"
                  }`}
                >
                  <Utensils size={15} />
                  Meal Plan
                </button>
              </div>

              {/* Weekly workout accordion */}
              {activeTab === "workout" && (
                hasWorkout ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => navigate("/workout")}
                      className="w-full py-3 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                    >
                      <Dumbbell size={16} />
                      Start Today's Interactive Workout
                      <ArrowRight size={16} />
                    </button>

                    <div className="space-y-2">
                      {plan.weeklyWorkoutPlan.map((day, idx) => (
                        <WorkoutDayAccordion
                          key={idx}
                          day={day}
                          isOpen={openWorkoutDay === idx}
                          onToggle={() => setOpenWorkoutDay(openWorkoutDay === idx ? null : idx)}
                          onStartDay={() => navigate("/workout", { state: { dayIndex: idx } })}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="glass-card p-8 flex flex-col items-center justify-center text-center gap-3">
                    <Dumbbell size={24} className="text-slate-500" />
                    <p className="text-sm font-medium text-slate-300">No workout split yet</p>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Generate a 7-day workout routine with 5–6 exercises per training day.
                    </p>
                    <button
                      type="button"
                      onClick={handleGenerateWorkout}
                      disabled={isBusy}
                      className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5"
                    >
                      <Sparkles size={14} />
                      Generate Workout Plan
                    </button>
                  </div>
                )
              )}

              {/* Weekly meal accordion */}
              {activeTab === "meals" && (
                hasMeals ? (
                  <div className="space-y-2">
                    {plan.weeklyMealPlan.map((day, idx) => (
                      <MealDayAccordion
                        key={idx}
                        day={day}
                        isOpen={openMealDay === idx}
                        onToggle={() => setOpenMealDay(openMealDay === idx ? null : idx)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="glass-card p-8 flex flex-col items-center justify-center text-center gap-3">
                    <Utensils size={24} className="text-slate-500" />
                    <p className="text-sm font-medium text-slate-300">No meal plan yet</p>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Generate a 7-day meal plan matched to your calorie, protein, and diet targets.
                    </p>
                    <button
                      type="button"
                      onClick={handleGenerateMeals}
                      disabled={isBusy}
                      className="btn-primary text-xs py-2.5 px-4 flex items-center gap-1.5"
                    >
                      <Sparkles size={14} />
                      Generate Meal Plan
                    </button>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}