import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Search,
  Plus,
  Trash2,
  Utensils,
  ChevronDown,
  Camera,
  Loader2,
  Sparkles,
  CheckCircle2,
  Minus,
  Flame,
  Beef,
  Wheat,
  Droplet,
  Info,
  ScanLine,
  X,
  Image as ImageIcon,
} from "lucide-react";
import { dietApi, aiApi } from "../api/services";
import CalorieProgressBar from "../components/CalorieProgressBar.jsx";
import WaterIntakeCard from "../components/WaterIntakeCard.jsx";
import { getCache, setCache } from "../utils/cache";

const MEAL_TYPES = ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"];

function recomputeSummary(prev, nextLogs) {
  if (!prev) return prev;
  const caloriesConsumed =
    Math.round(nextLogs.reduce((sum, l) => sum + (Number(l.calories) || 0), 0) * 10) / 10;
  const proteinConsumed =
    Math.round(nextLogs.reduce((sum, l) => sum + (Number(l.protein) || 0), 0) * 10) / 10;
  const calorieGoal = Number(prev.calorieGoal) || 0;
  const surplusOrDeficit = Math.round((caloriesConsumed - calorieGoal) * 10) / 10;

  return {
    ...prev,
    logs: nextLogs,
    caloriesConsumed,
    proteinConsumed,
    surplusOrDeficit,
    goalMet: caloriesConsumed >= calorieGoal,
  };
}

async function compressImageFile(file, maxDimension = 1024, quality = 0.78) {
  if (!file || !file.type?.startsWith("image/")) return file;

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const { width, height } = img;

      if (width <= maxDimension && height <= maxDimension && file.size <= 350 * 1024) {
        resolve(file);
        return;
      }

      const scale = Math.min(1, maxDimension / Math.max(width, height));
      const targetW = Math.round(width * scale);
      const targetH = Math.round(height * scale);

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, targetW, targetH);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const baseName = file.name ? file.name.replace(/\.[^.]+$/, "") : "food-scan";
          resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
        },
        "image/jpeg",
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function FoodSearchDropdown({ onSelect, selectedFood }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef(null);

  const search = useCallback(async (q) => {
    setLoading(true);
    try {
      const { data } = await dietApi.searchFoods(q);
      setResults(data);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (open) search(query);
    }, 250);
    return () => clearTimeout(timeout);
  }, [query, open, search]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={wrapperRef}>
      <label className="label-text">Food Item</label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="input-field flex items-center justify-between text-left"
      >
        <span className={selectedFood ? "text-slate-100" : "text-slate-500"}>
          {selectedFood ? selectedFood.name : "Search for a food item..."}
        </span>
        <ChevronDown
          size={16}
          className={`text-slate-500 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute z-20 mt-2 w-full glass-card p-2 max-h-72 overflow-y-auto animate-fade-in bg-slate-800/95">
          <div className="relative mb-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15} />
            <input
              autoFocus
              className="w-full bg-slate-900/70 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500/50"
              placeholder="e.g. chicken, oats, whey..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {loading ? (
            <p className="text-xs text-slate-500 text-center py-4">Searching...</p>
          ) : results.length ? (
            results.map((food) => (
              <button
                key={food.id}
                type="button"
                onClick={() => {
                  onSelect(food);
                  setOpen(false);
                  setQuery("");
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg hover:bg-emerald-500/10 transition-all duration-200 text-left"
              >
                <span className="text-sm text-slate-200">{food.name}</span>
                <span className="text-xs text-slate-500">{food.caloriesPer100g} kcal/100g</span>
              </button>
            ))
          ) : (
            <p className="text-xs text-slate-500 text-center py-4">No food items found.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function DietPage() {
  const cachedDiet = getCache("diet_summary");
  const [summary, setSummary] = useState(cachedDiet);
  const [loading, setLoading] = useState(!cachedDiet);
  const [selectedFood, setSelectedFood] = useState(null);
  const [quantity, setQuantity] = useState(100);
  const [mealType, setMealType] = useState("BREAKFAST");
  const [submitting, setSubmitting] = useState(false);
  const [deletingIds, setDeletingIds] = useState(() => new Set());
  const [error, setError] = useState("");

  // Synchronous locks to block rapid double-taps in 0ms
  const submittingRef = useRef(false);
  const deletingIdsRef = useRef(new Set());

  // AI Scanner & Custom Camera States
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scannedResult, setScannedResult] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [successMsg, setSuccessMsg] = useState("");

  // Custom Camera logic
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [stream, setStream] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const galleryInputRef = useRef(null);

  const loadSummary = async () => {
    const { data } = await dietApi.getSummary();
    setSummary(data);
    setCache("diet_summary", data);
  };

  useEffect(() => {
    (async () => {
      try {
        if (!cachedDiet) setLoading(true);
        await loadSummary();
      } catch (err) {
        if (!cachedDiet) {
          setError("Couldn't load diet data. Please refresh.");
        }
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const handleLogFood = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    setError("");
    if (!selectedFood) return setError("Please select a food item first");

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const { data: savedLog } = await dietApi.logFood({
        foodItemId: selectedFood.id,
        quantityGrams: Number(quantity),
        mealType,
      });

      setSelectedFood(null);
      setQuantity(100);
      setCache("dashboard", null);

      setSummary((prev) => {
        if (!prev) return prev;
        const nextLogs = [savedLog, ...(prev.logs || []).filter((l) => l.id !== savedLog.id)];
        const updated = recomputeSummary(prev, nextLogs);
        setCache("diet_summary", updated);
        return updated;
      });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to log food");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (deletingIdsRef.current.has(id)) return;

    deletingIdsRef.current.add(id);
    setDeletingIds(new Set(deletingIdsRef.current));
    setError("");

    const previousSummary = summary;

    // Optimistic UI: row aur calorie/protein counter 0ms me update honge
    setSummary((prev) => {
      if (!prev) return prev;
      const nextLogs = (prev.logs || []).filter((l) => l.id !== id);
      const updated = recomputeSummary(prev, nextLogs);
      setCache("diet_summary", updated);
      return updated;
    });
    setCache("dashboard", null);

    try {
      await dietApi.deleteLog(id);
    } catch (err) {
      if (err.response?.status !== 404) {
        if (previousSummary) {
          setSummary(previousSummary);
          setCache("diet_summary", previousSummary);
        }
        setError("Failed to delete meal. Please try again.");
      }
    } finally {
      deletingIdsRef.current.delete(id);
      setDeletingIds(new Set(deletingIdsRef.current));
    }
  };

  // --- CUSTOM CAMERA FUNCTIONS ---
  const startCamera = async () => {
    setError("");
    setShowCameraModal(true);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error("Camera access denied", err);
      setError("Camera access denied. Please use the gallery instead.");
      setShowCameraModal(false);
      galleryInputRef.current?.click();
    }
  };

  const closeCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setShowCameraModal(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      if (!video.videoWidth || !video.videoHeight) return;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const file = new File([blob], "scan.jpg", { type: "image/jpeg" });
          closeCamera();
          processImage(file);
        },
        "image/jpeg",
        0.8
      );
    }
  };

  const handleGallerySelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      closeCamera();
      processImage(file);
    }
    if (galleryInputRef.current) galleryInputRef.current.value = "";
  };

  const processImage = async (file) => {
    if (!file) return;
    const imageUrl = URL.createObjectURL(file);
    setImagePreview(imageUrl);

    setError("");
    setScannedResult(null);
    setSuccessMsg("");
    setScanning(true);
    setScanProgress(0);

    const progressInterval = setInterval(() => {
      setScanProgress((prev) => (prev >= 95 ? 95 : prev + Math.floor(Math.random() * 15) + 5));
    }, 400);

    try {
      const compressedFile = await compressImageFile(file);
      const { data: scan } = await aiApi.scanFood(compressedFile);
      clearInterval(progressInterval);
      setScanProgress(100);

      setTimeout(() => {
        setScannedResult(scan);
        setScanning(false);
        setImagePreview(null);
      }, 700);
    } catch (err) {
      clearInterval(progressInterval);
      setScanning(false);
      setImagePreview(null);
      setError(err.response?.data?.message || "Couldn't analyze that image. Try a clearer photo.");
    }
  };

  const updateScannedItemWeight = (index, delta) => {
    const updatedItems = [...scannedResult.items];
    const newWeight = Math.max(10, updatedItems[index].estimatedWeightGrams + delta);
    updatedItems[index].estimatedWeightGrams = newWeight;
    setScannedResult({ ...scannedResult, items: updatedItems });
  };

  const removeScannedItem = (index) => {
    const updatedItems = scannedResult.items.filter((_, i) => i !== index);
    setScannedResult({ ...scannedResult, items: updatedItems });
  };

  const handleLogScannedBatch = async () => {
    if (submittingRef.current || !scannedResult?.items?.length) return;

    submittingRef.current = true;
    setSubmitting(true);
    setError("");

    const totalAddedCals = scannedResult.items.reduce((acc, item) => {
      return acc + (item.caloriesPer100g * item.estimatedWeightGrams) / 100;
    }, 0);

    try {
      const savedLogs = await Promise.all(
        scannedResult.items.map(async (item) => {
          const { data: foodItem } = await dietApi.findOrCreateFood({
            name: item.foodName,
            caloriesPer100g: item.caloriesPer100g,
            proteinPer100g: item.proteinPer100g,
          });
          const { data: savedLog } = await dietApi.logFood({
            foodItemId: foodItem.id,
            quantityGrams: Number(item.estimatedWeightGrams),
            mealType,
          });
          return savedLog;
        })
      );

      setCache("dashboard", null);
      setSummary((prev) => {
        if (!prev) return prev;
        const addedIds = new Set(savedLogs.map((l) => l.id));
        const nextLogs = [
          ...[...savedLogs].reverse(),
          ...(prev.logs || []).filter((l) => !addedIds.has(l.id)),
        ];
        const updated = recomputeSummary(prev, nextLogs);
        setCache("diet_summary", updated);
        return updated;
      });

      setSuccessMsg(
        `Awesome! Added ${Math.round(totalAddedCals)} calories to your ${mealType.toLowerCase()}. 🔥`
      );
      setScannedResult(null);
    } catch (err) {
      setError("Failed to log one or more scanned items.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96 text-slate-500 animate-pulse">
        Loading diet data...
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="glass-card p-6 text-red-400 text-sm">
        {error || "Unable to load diet summary. Please refresh."}
      </div>
    );
  }

  const activeScannedItems = scannedResult?.items || [];
  const totals = activeScannedItems.reduce(
    (acc, item) => {
      const multiplier = item.estimatedWeightGrams / 100;
      return {
        cals: acc.cals + (item.caloriesPer100g || 0) * multiplier,
        prot: acc.prot + (item.proteinPer100g || 0) * multiplier,
        carb: acc.carb + (item.carbsPer100g || 0) * multiplier,
        fat: acc.fat + (item.fatPer100g || 0) * multiplier,
      };
    },
    { cals: 0, prot: 0, carb: 0, fat: 0 }
  );

  return (
    <div className="space-y-6 animate-fade-in relative">
      {/* CUSTOM CAMERA MODAL UI */}
      {showCameraModal && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center animate-fade-in">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover"
          />

          <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-6">
            <div className="w-full max-w-sm aspect-square border-2 border-white/40 rounded-3xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.6)]">
              <div className="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-emerald-500 rounded-tl-xl"></div>
              <div className="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-emerald-500 rounded-tr-xl"></div>
              <div className="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-emerald-500 rounded-bl-xl"></div>
              <div className="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-emerald-500 rounded-br-xl"></div>
            </div>
          </div>

          <p className="absolute top-16 text-white font-medium bg-black/50 px-5 py-2.5 rounded-full backdrop-blur-md text-sm z-10">
            Position food within frame
          </p>

          <div className="absolute bottom-0 w-full p-8 pb-12 flex justify-between items-center bg-gradient-to-t from-black via-black/80 to-transparent z-10">
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="p-4 bg-slate-800/80 rounded-full text-white hover:bg-slate-700 transition-colors"
            >
              <ImageIcon size={24} />
            </button>

            <button
              type="button"
              onClick={capturePhoto}
              className="w-20 h-20 bg-white/20 rounded-full p-1.5 flex items-center justify-center transition-transform active:scale-90"
            >
              <div className="w-full h-full bg-white rounded-full"></div>
            </button>

            <button
              type="button"
              onClick={closeCamera}
              className="p-4 bg-slate-800/80 rounded-full text-white hover:bg-slate-700 transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}

      {/* Hidden Gallery Input */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleGallerySelect}
      />

      {/* LASER SCAN OVERLAY */}
      {scanning && (
        <div className="fixed inset-0 z-[110] bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-fade-in">
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-2xl overflow-hidden border-2 border-slate-700 shadow-2xl mb-8 bg-slate-900">
            {imagePreview && (
              <img src={imagePreview} alt="scanning" className="w-full h-full object-cover opacity-60" />
            )}
            <div
              className="absolute left-0 w-full h-[3px] bg-emerald-400 shadow-[0_0_25px_8px_rgba(52,211,119,0.7)] transition-all duration-300 ease-linear flex items-center justify-center"
              style={{ top: `${scanProgress}%` }}
            >
              <ScanLine className="text-white absolute opacity-50" size={32} />
            </div>
            <div className="absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-emerald-500"></div>
            <div className="absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-emerald-500"></div>
            <div className="absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-emerald-500"></div>
            <div className="absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-emerald-500"></div>
          </div>
          <h2 className="text-4xl font-black text-slate-100 mb-2">{scanProgress}%</h2>
          <p className="text-sm text-emerald-400 font-medium tracking-wide">
            {scanProgress < 30
              ? "Extracting image data..."
              : scanProgress < 70
              ? "Identifying ingredients via AI..."
              : "Calculating accurate macros..."}
          </p>
        </div>
      )}

      {/* SUCCESS MODAL */}
      {successMsg && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-emerald-500/50 p-6 rounded-2xl max-w-sm w-full text-center shadow-2xl space-y-5 transform transition-all">
            <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 size={36} className="text-emerald-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-100 mb-1">Meal Logged!</h3>
              <p className="text-sm text-slate-400">{successMsg}</p>
            </div>
            <button onClick={() => setSuccessMsg("")} className="btn-primary w-full py-3">
              View Progress
            </button>
          </div>
        </div>
      )}

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Diet Logger</h1>
        <p className="text-slate-500 text-sm mt-1">Fuel the surplus. Every gram counts toward mass.</p>
      </div>

      <CalorieProgressBar
        consumed={summary.caloriesConsumed}
        goal={summary.calorieGoal}
        surplusOrDeficit={summary.surplusOrDeficit}
        goalMet={summary.goalMet}
        proteinConsumed={summary.proteinConsumed}
        proteinGoal={summary.proteinGoal}
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* LEFT COLUMN: LOGGING AREA */}
        <div className="lg:col-span-2 space-y-4">
          {error && (
            <div className="px-3 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
              {error}
            </div>
          )}

          {scannedResult ? (
            <div className="glass-card p-5 border border-emerald-500/40 bg-slate-900/90 shadow-2xl animate-fade-in space-y-5">
              <div className="flex items-start justify-between border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2 mb-1">
                    <Sparkles size={18} className="text-emerald-400" /> AI Analysis
                  </h2>
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 w-fit">
                    <CheckCircle2 size={12} className="text-emerald-400" />
                    <span className="text-[10px] text-emerald-300 font-bold tracking-widest uppercase">
                      Trained on 10,000+ foods
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setScannedResult(null)}
                  className="p-1.5 rounded-full bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
                >
                  ✕
                </button>
              </div>

              {activeScannedItems.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <div className="w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Info size={24} className="text-slate-400" />
                  </div>
                  <p className="text-sm text-slate-300 font-medium">
                    Couldn't identify the food clearly.
                  </p>
                  <p className="text-xs text-slate-500">
                    Please try again with a better lit or closer photo.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-slate-950/60 py-3 px-1 rounded-xl border border-slate-800 shadow-inner flex flex-col items-center">
                      <Flame size={16} className="text-orange-400 mb-1 opacity-80" />
                      <p className="text-orange-400 font-black text-sm">{Math.round(totals.cals)}</p>
                      <p className="text-[9px] text-slate-500 uppercase mt-0.5">Kcal</p>
                    </div>
                    <div className="bg-slate-950/60 py-3 px-1 rounded-xl border border-slate-800 shadow-inner flex flex-col items-center">
                      <Beef size={16} className="text-emerald-400 mb-1 opacity-80" />
                      <p className="text-emerald-400 font-black text-sm">{Math.round(totals.prot)}g</p>
                      <p className="text-[9px] text-slate-500 uppercase mt-0.5">Protein</p>
                    </div>
                    <div className="bg-slate-950/60 py-3 px-1 rounded-xl border border-slate-800 shadow-inner flex flex-col items-center">
                      <Wheat size={16} className="text-blue-400 mb-1 opacity-80" />
                      <p className="text-blue-400 font-black text-sm">{Math.round(totals.carb)}g</p>
                      <p className="text-[9px] text-slate-500 uppercase mt-0.5">Carbs</p>
                    </div>
                    <div className="bg-slate-950/60 py-3 px-1 rounded-xl border border-slate-800 shadow-inner flex flex-col items-center">
                      <Droplet size={16} className="text-amber-400 mb-1 opacity-80" />
                      <p className="text-amber-400 font-black text-sm">{Math.round(totals.fat)}g</p>
                      <p className="text-[9px] text-slate-500 uppercase mt-0.5">Fat</p>
                    </div>
                  </div>

                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                    {activeScannedItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex flex-col bg-slate-800/40 hover:bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/50 transition-colors"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <span className="text-sm font-semibold text-slate-100">
                            {item.foodName}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeScannedItem(idx)}
                            className="text-slate-500 hover:text-red-400 p-1 bg-slate-900/50 rounded-md"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 bg-slate-950/80 rounded-lg p-1 border border-slate-800">
                            <button
                              type="button"
                              onClick={() => updateScannedItemWeight(idx, -10)}
                              className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="text-xs font-mono font-medium w-12 text-center text-slate-200">
                              {item.estimatedWeightGrams}g
                            </span>
                            <button
                              type="button"
                              onClick={() => updateScannedItemWeight(idx, 10)}
                              className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                          <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-md">
                            {Math.round((item.caloriesPer100g * item.estimatedWeightGrams) / 100)} kcal
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-slate-800 mt-2">
                    <label className="label-text mb-2 block">Select Meal Time</label>
                    <div className="grid grid-cols-2 gap-2 mb-5">
                      {MEAL_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setMealType(type)}
                          className={`py-2 rounded-lg text-xs font-bold tracking-wide capitalize border transition-all ${
                            mealType === type
                              ? "bg-emerald-500/15 border-emerald-500 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.15)]"
                              : "bg-slate-900/40 border-slate-700 text-slate-400 hover:border-slate-500"
                          }`}
                        >
                          {type.toLowerCase()}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleLogScannedBatch}
                      className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-bold text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 transition-all transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {submitting ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <Plus size={18} />
                      )}
                      {submitting
                        ? "Logging your gains..."
                        : `Log ${activeScannedItems.length} items (${Math.round(totals.cals)} kcal)`}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="glass-card p-5 sm:p-6 h-fit">
              <h2 className="text-sm font-semibold text-slate-100 mb-4">Log a Meal</h2>
              <form onSubmit={handleLogFood} className="space-y-4">
                <div className="flex items-end gap-2">
                  <div className="flex-1 min-w-0">
                    <FoodSearchDropdown onSelect={setSelectedFood} selectedFood={selectedFood} />
                  </div>
                  <button
                    type="button"
                    onClick={startCamera}
                    title="Scan food with AI"
                    className="w-[46px] h-[46px] rounded-xl bg-slate-900/60 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/15 hover:border-emerald-400 hover:shadow-[0_0_15px_rgba(16,185,129,0.2)] flex items-center justify-center transition-all group relative overflow-hidden"
                  >
                    <Camera
                      size={20}
                      className="group-hover:scale-110 transition-transform relative z-10"
                    />
                    <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-emerald-400/20 to-transparent opacity-0 group-hover:opacity-100 transform translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-500"></div>
                  </button>
                </div>

                <div>
                  <label className="label-text">Quantity (grams)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    disabled={submitting}
                    className="input-field"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                  />
                </div>

                <div>
                  <label className="label-text">Meal Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {MEAL_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        disabled={submitting}
                        onClick={() => setMealType(type)}
                        className={`py-2.5 rounded-xl text-xs font-semibold capitalize border transition-all ${
                          mealType === type
                            ? "bg-emerald-500/15 border-emerald-500 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.15)]"
                            : "bg-slate-900/40 border-slate-700 text-slate-400"
                        }`}
                      >
                        {type.toLowerCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full flex items-center justify-center gap-2"
                >
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                  {submitting ? "Logging..." : "Log Meal"}
                </button>
              </form>
            </div>
          )}

          {/* Hydration Tracker Card */}
          <WaterIntakeCard />
        </div>

        {/* RIGHT COLUMN: TODAY'S LOGS */}
        <div className="lg:col-span-3 glass-card p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <Utensils size={16} className="text-emerald-400" />
            <h2 className="text-sm font-semibold text-slate-100">Today's Meals</h2>
          </div>
          {summary?.logs?.length ? (
            <div className="space-y-2">
              {summary.logs.map((log) => {
                const isDeleting = deletingIds.has(log.id);
                return (
                  <div
                    key={log.id}
                    className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-slate-700 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-200">{log.foodItem.name}</p>
                      <p className="text-xs text-slate-500 capitalize mt-0.5">
                        {log.mealType.toLowerCase()} · <span className="font-mono">{log.quantityGrams}g</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-5">
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-400">
                          {Math.round(log.calories)} kcal
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {Math.round(log.protein)}g protein
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleDelete(log.id)}
                        className="text-slate-500 hover:text-red-400 p-1.5 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 space-y-3 text-center">
              <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-2 border border-slate-700/50">
                <Utensils size={24} className="text-slate-500" />
              </div>
              <p className="text-sm font-medium text-slate-300">No meals logged today</p>
              <p className="text-xs text-slate-500 max-w-[200px]">
                Scan a photo or search for food to start fueling your bulk!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}