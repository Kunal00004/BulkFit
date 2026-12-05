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
  "lunges": "bodyweight walking lunge",
  "walking lunges": "bodyweight walking lunge",
  "bulgarian split squats": "single leg squat",
  "plank": "plank",
  "front plank": "plank",
  "side plank": "side bridge",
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
  "resistance band chest press": "bench press with bands",
  "resistance band chest fly": "resistance band chest fly",
  "resistance band lat pulldown": "resistance band lat pulldown",
  "resistance band seated row": "resistance band seated row",
  "resistance band face pulls": "band pull apart",
  "resistance band pull apart": "band pull apart",
  "resistance band bicep curls": "biceps curl with bands",
  "resistance band tricep pushdown": "resistance band tricep pushdown",
  "resistance band lateral raises": "lateral raise with bands",
  "resistance band shoulder press": "shoulder press with bands",
  "resistance band squats": "squats with bands",
  "resistance band glute bridge": "butt lift bridge",
};

const BAND_SETUP_META = {
  "resistance band chest press": {
    anchor: "Door Anchor (Chest Height)",
    attachment: "Handles",
    muscle: "Chest",
  },
  "resistance band chest fly": {
    anchor: "Door Anchor (Shoulder Height)",
    attachment: "Handles",
    muscle: "Chest",
  },
  "resistance band lat pulldown": {
    anchor: "Door Anchor (Top of Door)",
    attachment: "Handles",
    muscle: "Lats / Back",
  },
  "resistance band seated row": {
    anchor: "Around Feet or Low Door Anchor",
    attachment: "Handles",
    muscle: "Middle Back",
  },
  "resistance band face pulls": {
    anchor: "Door Anchor (Eye Level)",
    attachment: "Handles",
    muscle: "Rear Delts / Upper Back",
  },
  "resistance band bicep curls": {
    anchor: "Under Both Feet",
    attachment: "Handles",
    muscle: "Biceps",
  },
  "resistance band tricep pushdown": {
    anchor: "Door Anchor (Top of Door)",
    attachment: "Handles",
    muscle: "Triceps",
  },
  "resistance band lateral raises": {
    anchor: "Under Feet",
    attachment: "Handles",
    muscle: "Shoulders",
  },
  "resistance band shoulder press": {
    anchor: "Under Feet",
    attachment: "Handles",
    muscle: "Shoulders",
  },
  "resistance band squats": {
    anchor: "Under Feet / Ankle Straps",
    attachment: "Handles / Ankle Straps",
    muscle: "Quads / Glutes",
  },
  "resistance band glute bridge": {
    anchor: "Across Hips / Above Knees",
    attachment: "Tube / Loop",
    muscle: "Glutes",
  },
};

const BAND_FORM_CUES = {
  "resistance band chest press": [
    "Anchor the resistance tube behind you at chest height using a door anchor or sturdy post, and grab the handles.",
    "Step forward into a staggered stance with a slight forward lean, core braced, and press the handles forward until arms extend.",
    "Control the return slowly for 2–3 seconds while keeping tension on the tube."
  ],
  "resistance band chest fly": [
    "Secure the tube anchor behind you at shoulder height, hold the handles with a slight bend in your elbows, and step forward.",
    "Bring both hands together in a wide arc in front of your chest, squeezing your pecs at peak contraction.",
    "Open your arms slowly back to the starting stretch without letting the band snap."
  ],
  "resistance band lat pulldown": [
    "Anchor the tube securely at the top of a door or high point, kneel or sit upright, and hold the handles wide.",
    "Pull your elbows down and slightly back toward your ribs while engaging your lats and keeping your chest up.",
    "Return arms overhead under control until you feel a lat stretch."
  ],
  "resistance band seated row": [
    "Sit on the floor with legs slightly bent and loop the tube securely around the arches of your feet (or use a low door anchor), holding both handles.",
    "Sit tall with chest up and pull the handles toward your lower ribs while squeezing your shoulder blades together.",
    "Extend arms forward slowly over 2–3 seconds without rounding your lower back."
  ],
  "resistance band face pulls": [
    "Anchor the tube at upper-chest or eye level and hold the handles with palms facing inward or slightly down.",
    "Pull the handles toward your face while flaring elbows high and externally rotating your hands.",
    "Pause briefly on rear delts and upper back, then return slowly."
  ],
  "resistance band bicep curls": [
    "Stand on the center of the resistance tube or loop it under your feet, holding the handles with palms up.",
    "Keep elbows pinned to your sides and curl the handles up toward your shoulders without swinging your torso.",
    "Lower slowly for 2–3 seconds to keep constant tension on the biceps."
  ],
  "resistance band tricep pushdown": [
    "Anchor the tube at the top of a door and grab the handles with elbows tucked close to your ribs.",
    "Extend your forearms downward until your elbows lock out, squeezing your triceps at the bottom.",
    "Let your forearms come back up smoothly without letting your elbows drift forward."
  ],
  "resistance band lateral raises": [
    "Stand on the tube with feet shoulder-width apart and hold the handles at your sides with a slight elbow bend.",
    "Raise your arms out to the sides up to shoulder height, leading with your elbows and keeping shoulders down.",
    "Lower back down slowly with control—avoid shrugging or jerking."
  ],
  "resistance band shoulder press": [
    "Stand on the resistance tube and bring the handles to shoulder height with palms facing forward or neutral.",
    "Press the handles overhead until arms are extended without arching your lower back.",
    "Lower back to shoulder height under steady control."
  ],
  "resistance band squats": [
    "Stand on the tube with feet shoulder-width apart and hold the handles at shoulder level (or use ankle straps/band above knees).",
    "Sit hips back and down into a squat while tracking knees over toes and keeping chest proud.",
    "Drive through mid-foot/heels back to standing."
  ],
  "resistance band glute bridge": [
    "Lie on your back with knees bent and feet flat; secure the band/tube across your hip crease or around thighs.",
    "Brace your core and drive through your heels to lift hips until torso and thighs align, squeezing glutes at the top.",
    "Lower hips back down smoothly without over-arching the lower back."
  ]
};

const GYM_EQUIPMENT_BLOCKLIST = new Set([
  "cable",
  "machine",
  "barbell",
  "e-z curl bar",
  "kettlebells",
  "smith machine",
]);

function stripTrailingPrescription(rawText = "") {
  return String(rawText)
    .replace(/\s*[-–:|]\s*\d+\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:s|sec|secs|min)?(?:\s+(?:each|per)\s+(?:side|leg|arm))?\s*$/i, "")
    .replace(/\s+\d+\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:s|sec|secs|min)?(?:\s+(?:each|per)\s+(?:side|leg|arm))?\s*$/i, "")
    .replace(/\s+(?:each|per)\s+(?:side|leg|arm)\s*$/i, "")
    .trim();
}

export function normalizeExerciseName(str = "") {
  const withoutRx = stripTrailingPrescription(str);
  return withoutRx
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\bwith\s+(?:door\s+anchor|handles?|ankle\s+straps?|resistance\s+(?:tubes?|bands?))\b/g, " ")
    .replace(/\bdb\b/g, "dumbbell")
    .replace(/\bbb\b/g, "barbell")
    .replace(/\bbw\b/g, "bodyweight")
    .replace(/\bresistance\s+tubes?\b/g, "resistance band")
    .replace(/\btubes?\b/g, "band")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parsePlanExercise(raw) {
  if (raw && typeof raw === "object") {
    const sets = Number(raw.sets) || 3;
    const reps = Number(raw.reps) || 12;
    return {
      name: stripTrailingPrescription(String(raw.name || "Exercise")).trim(),
      targetSets: Math.min(8, Math.max(1, sets)),
      targetReps: Math.max(1, reps),
      repLabel: String(raw.reps || reps),
    };
  }

  const text = String(raw || "").trim();
  const match = text.match(/^(.*?)\s*[-–:|]\s*(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?\s*(?:s|sec|secs|min)?(?:\s+(?:each|per)\s+(?:side|leg|arm))?)\s*$/i);

  if (match) {
    const name = match[1].trim();
    const sets = Math.min(8, Math.max(1, parseInt(match[2], 10) || 3));
    const repLabel = match[3].trim();
    const firstRepNum = parseInt(repLabel, 10) || 12;
    return { name, targetSets: sets, targetReps: firstRepNum, repLabel };
  }

  const altMatch = text.match(/^(.*?)\s+(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?(?:\s+(?:each|per)\s+(?:side|leg|arm))?)\s*$/i);
  if (altMatch) {
    const name = altMatch[1].trim();
    const sets = Math.min(8, Math.max(1, parseInt(altMatch[2], 10) || 3));
    const repLabel = altMatch[3].trim();
    const firstRepNum = parseInt(repLabel, 10) || 12;
    return { name, targetSets: sets, targetReps: firstRepNum, repLabel };
  }

  const cleanedName = stripTrailingPrescription(text);
  return {
    name: cleanedName || "Exercise",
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

function findBestMatch(list, queryName, { requireBand = false } = {}) {
  if (!list || !list.length) return null;

  const rawNorm = normalizeExerciseName(queryName);
  const target = ALIAS_MAP[rawNorm] || rawNorm;
  const targetTokens = target.split(" ").filter((t) => t.length > 1);

  let bestItem = null;
  let bestScore = 0;

  for (const item of list) {
    const itemName = normalizeExerciseName(item.name || item.title || "");
    if (!itemName) continue;

    if (requireBand && !itemName.includes("band")) {
      continue;
    }

    if (itemName === target || itemName === rawNorm) {
      return item;
    }

    let score = 0;
    if (target.length >= 5 && itemName.includes(target)) {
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

  return bestScore >= 0.5 ? bestItem : null;
}

function resolveGifUrl(item) {
  if (!item) return null;
  const candidate = item.gifUrl || item.gif || item.imageUrl || item.url;
  if (!candidate || typeof candidate !== "string") return null;
  if (candidate.startsWith("http")) return candidate;
  return `${GIF_DB_BASE}/${candidate.replace(/^\/+/, "")}`;
}

export async function findExerciseDemo(exerciseName) {
  const cleanQuery = stripTrailingPrescription(exerciseName) || exerciseName;
  const rawNorm = normalizeExerciseName(cleanQuery);
  const isBandOrTube = /\b(resistance\s+band|resistance\s+tube|band|tube)\b/.test(rawNorm);

  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${cleanQuery} exercise proper form tutorial`
  )}`;

  const [gifList, freeList] = await Promise.all([loadGifDb(), loadFreeDb()]);

  const gifMatch = findBestMatch(gifList, cleanQuery, { requireBand: isBandOrTube });
  const rawFreeMatch = findBestMatch(freeList, cleanQuery);

  const isGymMachineMatch =
    isBandOrTube &&
    rawFreeMatch?.equipment &&
    GYM_EQUIPMENT_BLOCKLIST.has(String(rawFreeMatch.equipment).toLowerCase());

  const freeMatch = isGymMachineMatch ? null : rawFreeMatch;

  const gifUrl = resolveGifUrl(gifMatch);
  const images =
    freeMatch?.images?.length > 0
      ? freeMatch.images.map((img) => `${FREE_DB_IMG_BASE}${img}`)
      : [];

  const setupMeta = isBandOrTube
    ? BAND_SETUP_META[rawNorm] || {
        anchor: "Door Anchor / Under Feet",
        attachment: "Handles",
        muscle: null,
      }
    : null;

  const matchedBaseName = freeMatch?.name || gifMatch?.name || cleanQuery;
  const displayMatchedName = isBandOrTube
    ? matchedBaseName.toLowerCase() === cleanQuery.toLowerCase()
      ? cleanQuery
      : `${cleanQuery} (ref: ${matchedBaseName})`
    : matchedBaseName;

  const instructions =
    (isBandOrTube && BAND_FORM_CUES[rawNorm]) || freeMatch?.instructions || [];

  const primaryMuscles =
    freeMatch?.primaryMuscles?.length > 0
      ? freeMatch.primaryMuscles
      : setupMeta?.muscle
      ? [setupMeta.muscle]
      : [];

  const equipment = isBandOrTube
    ? "resistance tube / band"
    : freeMatch?.equipment || null;

  return {
    matchedName: displayMatchedName,
    gifUrl,
    images,
    instructions,
    primaryMuscles,
    equipment,
    bandSetup: setupMeta,
    youtubeUrl,
  };
}