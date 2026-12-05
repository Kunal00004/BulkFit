const GIF_DB_BASE = "https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0";
const FREE_DB_JSON = "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/dist/exercises.json";
const FREE_DB_IMG_BASE = "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/";

let gifDbPromise = null;
let freeDbPromise = null;

const ALIAS_MAP = {
  "push ups": "pushups",
  "pushup": "pushups",
  "normal push ups": "pushups",
  "diamond push ups": "close grip pushup",
  "incline push ups": "incline pushup",
  "decline push ups": "decline pushup",
  "pike push ups": "pike pushup",
  "chair dips": "bench dips",
  "tricep dips": "bench dips",
  "pull ups": "pullups",
  "chin ups": "chinup",
  "bodyweight squats": "bodyweight squat",
  "squats": "bodyweight squat",
  "bulgarian split squats": "single leg squat",
  "plank shoulder taps": "plank",
  "glute bridges": "butt lift bridge",
  "inverted rows": "inverted row",
  "hanging leg raises": "hanging leg raise",
  "superman hold": "superman",
  "wall handstand hold": "handstand pushups",
  "dumbbell shoulder press": "dumbbell shoulder press",
  "seated dumbbell shoulder press": "seated dumbbell press",
  "lateral raises": "side lateral raise",
  "bicep curls": "dumbbell bicep curl",
  "hammer curls": "hammer curls",
  "resistance band chest press": "band chest press",
  "resistance band chest fly": "cable crossover",
  "resistance band lat pulldown": "band assisted pull up",
  "resistance band seated row": "seated cable rows",
  "resistance band face pulls": "face pull",
  "resistance band bicep curls": "band bicep curl",
  "resistance band tricep pushdown": "triceps pushdown",
  "resistance band lateral raises": "side lateral raise",
  "resistance band shoulder press": "band shoulder press",
  "resistance band squats": "band squat",
};

export function normalizeExerciseName(str = "") {
  return String(str)
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\bdb\b/g, "dumbbell")
    .replace(/\bbb\b/g, "barbell")
    .replace(/\bbw\b/g, "bodyweight")
    .replace(/\bresistance\s+tubes?\b/g, "resistance band")
    .replace(/\btubes?\b/g, "band")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses both new AI format ("Push-Ups - 4x12", "Dumbbell Press - 3x10-12")
 * and old plain format ("Push-ups") safely.
 */
export function parsePlanExercise(raw) {
  if (raw && typeof raw === "object") {
    const sets = Number(raw.sets) || 3;
    const reps = Number(raw.reps) || 12;
    return {
      name: String(raw.name || "Exercise").trim(),
      targetSets: Math.min(8, Math.max(1, sets)),
      targetReps: Math.max(1, reps),
      repLabel: String(raw.reps || reps),
    };
  }

  const text = String(raw || "").trim();
  const match = text.match(/^(.*?)\s*[-–:|]\s*(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?\s*(?:s|sec|secs|min)?)\s*$/i);

  if (match) {
    const name = match[1].trim();
    const sets = Math.min(8, Math.max(1, parseInt(match[2], 10) || 3));
    const repLabel = match[3].trim();
    const firstRepNum = parseInt(repLabel, 10) || 12;
    return { name, targetSets: sets, targetReps: firstRepNum, repLabel };
  }

  const altMatch = text.match(/^(.*?)\s+(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?)\s*$/i);
  if (altMatch) {
    const name = altMatch[1].trim();
    const sets = Math.min(8, Math.max(1, parseInt(altMatch[2], 10) || 3));
    const repLabel = altMatch[3].trim();
    const firstRepNum = parseInt(repLabel, 10) || 12;
    return { name, targetSets: sets, targetReps: firstRepNum, repLabel };
  }

  return {
    name: text || "Exercise",
    targetSets: 3,
    targetReps: 12,
    repLabel: "12",
  };
}

async function loadGifDb() {
  if (!gifDbPromise) {
    gifDbPromise = fetch(`${GIF_DB_BASE}/api/en/exercises.json`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => (Array.isArray(data) ? data : data?.exercises || []))
      .catch(() => []);
  }
  return gifDbPromise;
}

async function loadFreeDb() {
  if (!freeDbPromise) {
    freeDbPromise = fetch(FREE_DB_JSON)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => (Array.isArray(data) ? data : []))
      .catch(() => []);
  }
  return freeDbPromise;
}

function findBestMatch(list, queryName) {
  if (!list || !list.length) return null;

  const rawNorm = normalizeExerciseName(queryName);
  const target = ALIAS_MAP[rawNorm] || rawNorm;
  const targetTokens = target.split(" ").filter((t) => t.length > 1);

  let bestItem = null;
  let bestScore = 0;

  for (const item of list) {
    const itemName = normalizeExerciseName(item.name || item.title || "");
    if (!itemName) continue;

    if (itemName === target || itemName === rawNorm) {
      return item;
    }

    let score = 0;
    if (itemName.includes(target) || target.includes(itemName)) {
      score = 0.85;
    } else {
      const itemTokens = itemName.split(" ").filter((t) => t.length > 1);
      const matches = targetTokens.filter((t) =>
        itemTokens.some((it) => it === t || it.startsWith(t) || t.startsWith(it))
      );
      if (matches.length > 0) {
        score = (matches.length * 2) / (targetTokens.length + itemTokens.length);
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestScore >= 0.45 ? bestItem : null;
}

function resolveGifUrl(item) {
  if (!item) return null;
  const candidate = item.gifUrl || item.gif || item.imageUrl || item.url;
  if (!candidate || typeof candidate !== "string") return null;
  if (candidate.startsWith("http")) return candidate;
  return `${GIF_DB_BASE}/${candidate.replace(/^\/+/, "")}`;
}

export async function findExerciseDemo(exerciseName) {
  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exerciseName} exercise proper form tutorial`
  )}`;

  const [gifList, freeList] = await Promise.all([loadGifDb(), loadFreeDb()]);

  const gifMatch = findBestMatch(gifList, exerciseName);
  const freeMatch = findBestMatch(freeList, exerciseName);

  const gifUrl = resolveGifUrl(gifMatch);
  const images =
    freeMatch?.images?.length > 0
      ? freeMatch.images.map((img) => `${FREE_DB_IMG_BASE}${img}`)
      : [];

  return {
    matchedName: freeMatch?.name || gifMatch?.name || exerciseName,
    gifUrl,
    images,
    instructions: freeMatch?.instructions || [],
    primaryMuscles: freeMatch?.primaryMuscles || [],
    equipment: freeMatch?.equipment || null,
    youtubeUrl,
  };
}