const GIF_DB_BASE = "https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0";
const FREE_DB_JSON = "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/dist/exercises.json";
const FREE_DB_IMG_BASE = "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/";

let gifDbPromise = null;
let freeDbPromise = null;

// Exact verified IDs & strict muscle/keyword rules for Resistance Tube exercises
const BAND_SPECS = {
  "resistance band chest press": {
    preferredIds: [],
    muscles: ["pectorals", "chest"],
    bandKeywords: [["chest", "press"], ["bench", "press"], ["press"]],
    cableKeywords: [["standing", "chest", "press"], ["chest", "press"], ["press"]],
    forbidden: ["pullover", "fly", "dip", "pushup", "pallof", "leg", "calf", "shoulder"],
    motionType: "chest-press",
    anchor: "Door Anchor (Chest Height)",
    attachment: "Handles",
    muscle: "Chest",
    cues: [
      "Anchor the resistance tube behind you at chest height and grab both handles.",
      "Step forward into a staggered stance, brace your core, and press forward smoothly.",
      "Control the return for 2–3 seconds while keeping steady tension on the chest.",
    ],
  },
  "resistance band chest fly": {
    preferredIds: [],
    muscles: ["pectorals", "chest"],
    bandKeywords: [["chest", "fly"], ["fly"], ["crossover"]],
    cableKeywords: [["standing", "fly"], ["chest", "fly"], ["crossover"], ["cross", "over"], ["fly"]],
    forbidden: ["reverse", "revers", "rear", "press", "pullover"],
    motionType: "chest-fly",
    anchor: "Door Anchor (Shoulder Height)",
    attachment: "Handles",
    muscle: "Chest",
    cues: [
      "Anchor the tube behind you at shoulder height and hold handles with slightly bent elbows.",
      "Bring both hands together in a wide arc in front of your chest and squeeze your pecs.",
      "Open back slowly to a comfortable stretch without letting the band snap.",
    ],
  },
  "resistance band lat pulldown": {
    preferredIds: [],
    muscles: ["lats", "upper-back", "back"],
    bandKeywords: [["lat", "pulldown"], ["pulldown"], ["pull", "down"]],
    cableKeywords: [["lat", "pulldown"], ["pulldown"], ["pull", "down"]],
    forbidden: ["pullover", "pushdown", "bicep", "curl", "tricep", "row"],
    motionType: "high-pulldown",
    anchor: "Door Anchor (Top of Door)",
    attachment: "Handles",
    muscle: "Lats / Back",
    cues: [
      "Secure the door anchor at the very top of the door, kneel upright, and hold handles wide.",
      "Drive your elbows down and slightly back toward your ribs while keeping chest proud.",
      "Return arms overhead under control until you feel a full lat stretch.",
    ],
  },
  "resistance band seated row": {
    preferredIds: [],
    muscles: ["upper-back", "lats", "back", "middle-back"],
    bandKeywords: [["seated", "row"], ["row"]],
    cableKeywords: [["seated", "row"], ["low", "row"], ["row"]],
    forbidden: ["upright", "rear", "delt", "high", "pullover", "pulldown"],
    motionType: "seated-row",
    anchor: "Around Feet / Low Anchor",
    attachment: "Handles",
    muscle: "Middle Back",
    cues: [
      "Sit on the floor with legs slightly bent and loop the tube securely around your feet.",
      "Keep your spine tall and pull handles toward your lower ribs, squeezing shoulder blades.",
      "Extend arms forward slowly over 2–3 seconds without rounding your lower back.",
    ],
  },
  "resistance band face pulls": {
    preferredIds: ["delts/band-standing-rear-delt-row", "delts/band-reverse-fly"],
    muscles: ["delts", "upper-back", "shoulders"],
    bandKeywords: [["rear", "delt", "row"], ["face", "pull"], ["reverse", "fly"]],
    cableKeywords: [["face", "pull"], ["rear", "delt", "row"]],
    forbidden: ["pullover", "barbell", "bench", "lying", "pulldown", "press"],
    motionType: "face-pull",
    anchor: "Door Anchor (Eye Level)",
    attachment: "Handles",
    muscle: "Rear Delts / Upper Back",
    cues: [
      "Anchor the tube at eye level, step back for tension, and grip handles with palms inward.",
      "Pull handles toward your forehead/ears while flaring elbows high and externally rotating.",
      "Pause 1 second on your rear delts and upper back, then return smoothly.",
    ],
  },
  "resistance band pull apart": {
    preferredIds: ["delts/band-reverse-fly", "delts/band-standing-rear-delt-row"],
    muscles: ["delts", "upper-back", "shoulders"],
    bandKeywords: [["reverse", "fly"], ["pull", "apart"], ["rear", "delt"]],
    cableKeywords: [["cross", "over", "revers", "fly"], ["reverse", "fly"]],
    forbidden: ["pullover", "barbell", "press", "chest"],
    motionType: "face-pull",
    anchor: "Held Between Both Hands",
    attachment: "Tube / Handles",
    muscle: "Rear Delts / Upper Back",
    cues: [
      "Hold the resistance tube straight out at chest height with arms extended and palms down.",
      "Pull the tube apart horizontally until it touches your chest, squeezing shoulder blades.",
      "Control the return back to center without shrugging your shoulders.",
    ],
  },
  "resistance band shoulder press": {
    preferredIds: ["delts/band-shoulder-press", "delts/band-twisting-overhead-press"],
    muscles: ["delts", "shoulders"],
    bandKeywords: [["shoulder", "press"], ["overhead", "press"]],
    cableKeywords: [["shoulder", "press"], ["overhead", "press"]],
    forbidden: ["chest", "bench", "leg", "pallof", "tricep", "calf"],
    motionType: "overhead-press",
    anchor: "Under Both Feet",
    attachment: "Handles",
    muscle: "Shoulders",
    cues: [
      "Stand firmly on the center of the tube and bring handles to shoulder height.",
      "Brace your core and press overhead until arms extend without arching your lower back.",
      "Lower back to ear/shoulder height under steady 2-second control.",
    ],
  },
  "resistance band lateral raises": {
    preferredIds: ["delts/band-front-lateral-raise"],
    muscles: ["delts", "shoulders"],
    bandKeywords: [["lateral", "raise"], ["side", "raise"]],
    cableKeywords: [["lateral", "raise"], ["side", "raise"]],
    forbidden: ["leg", "calf", "hip", "rear", "front"],
    motionType: "lateral-raise",
    anchor: "Under Both Feet",
    attachment: "Handles",
    muscle: "Side Delts",
    cues: [
      "Stand on the tube with feet shoulder-width apart and hold handles at your sides.",
      "Raise arms out to the sides up to shoulder height with a slight elbow bend.",
      "Lower slowly with control—avoid swinging your torso or shrugging traps.",
    ],
  },
  "resistance band front raise": {
    preferredIds: ["delts/band-front-raise"],
    muscles: ["delts", "shoulders"],
    bandKeywords: [["front", "raise"]],
    cableKeywords: [["front", "raise"], ["forward", "raise"]],
    forbidden: ["leg", "calf", "hip", "lateral"],
    motionType: "lateral-raise",
    anchor: "Under Both Feet",
    attachment: "Handles",
    muscle: "Front Delts",
    cues: [
      "Stand on the tube and hold handles in front of your thighs with palms facing down.",
      "Lift arms straight forward to shoulder height while keeping core tight.",
      "Lower smoothly under tension without leaning back.",
    ],
  },
  "resistance band bicep curls": {
    preferredIds: ["biceps/band-alternating-biceps-curl", "biceps/resistance-band-seated-biceps-curl"],
    muscles: ["biceps"],
    bandKeywords: [["bicep", "curl"], ["biceps", "curl"], ["curl"]],
    cableKeywords: [["cable", "curl"], ["standing", "curl"]],
    forbidden: ["leg", "hamstring", "wrist", "preacher", "lying", "overhead", "hammer"],
    motionType: "bicep-curl",
    anchor: "Under Both Feet",
    attachment: "Handles",
    muscle: "Biceps",
    cues: [
      "Stand on the tube with feet hip-width apart and hold handles with palms facing up.",
      "Keep elbows pinned to your sides and curl handles toward your shoulders.",
      "Lower slowly over 2–3 seconds to maintain constant tension on the biceps.",
    ],
  },
  "resistance band hammer curls": {
    preferredIds: ["biceps/cable-hammer-curl-with-rope", "biceps/band-alternating-biceps-curl"],
    muscles: ["biceps", "forearms"],
    bandKeywords: [["hammer", "curl"], ["biceps", "curl"]],
    cableKeywords: [["hammer", "curl"]],
    forbidden: ["leg", "wrist", "preacher", "lying"],
    motionType: "bicep-curl",
    anchor: "Under Both Feet",
    attachment: "Handles (Neutral Grip)",
    muscle: "Biceps / Brachialis",
    cues: [
      "Stand on the resistance tube and hold handles with thumbs pointing up (neutral grip).",
      "Pin elbows close to your ribs and curl handles up without swinging your body.",
      "Control the lowering phase all the way down until arms nearly extend.",
    ],
  },
  "resistance band tricep pushdown": {
    preferredIds: [],
    muscles: ["triceps"],
    bandKeywords: [["pushdown"], ["push", "down"], ["tricep", "extension"]],
    cableKeywords: [["pushdown"], ["push", "down"]],
    forbidden: ["overhead", "kickback", "lying", "pulldown", "bicep", "pullover", "bench"],
    motionType: "tricep-pushdown",
    anchor: "Door Anchor (Top of Door)",
    attachment: "Handles",
    muscle: "Triceps",
    cues: [
      "Anchor the tube at the top of a door and hold handles with elbows tucked to your ribs.",
      "Push forearms straight down until elbows lock out and squeeze triceps at the bottom.",
      "Let forearms rise back to 90° smoothly without letting elbows drift forward.",
    ],
  },
  "resistance band overhead tricep extension": {
    preferredIds: [],
    muscles: ["triceps"],
    bandKeywords: [["overhead", "tricep"], ["overhead", "extension"], ["tricep", "extension"]],
    cableKeywords: [["overhead", "tricep"], ["overhead", "extension"]],
    forbidden: ["pushdown", "lying", "kickback", "pullover", "bicep"],
    motionType: "overhead-press",
    anchor: "Under Back Foot / Low Anchor",
    attachment: "Handles",
    muscle: "Triceps (Long Head)",
    cues: [
      "Step on one end of the tube with your back foot and bring handles behind your head.",
      "Keep elbows pointing upward close to your head and extend forearms straight up.",
      "Lower slowly behind your head for a deep tricep stretch.",
    ],
  },
  "resistance band squats": {
    preferredIds: [],
    muscles: ["quads", "glutes"],
    bandKeywords: [["squat"]],
    cableKeywords: [["squat"]],
    bodyweightFallback: [["bodyweight", "squat"], ["squat"]],
    forbidden: ["curl", "press", "calf", "jump", "potty", "split", "sissy"],
    motionType: "squat",
    anchor: "Under Both Feet",
    attachment: "Handles at Shoulders",
    muscle: "Quads / Glutes",
    cues: [
      "Stand on the tube with feet shoulder-width apart and rack handles at shoulder height.",
      "Sit hips back and down until thighs are parallel to the floor with chest proud.",
      "Drive upward through mid-foot and heels against the increasing band tension.",
    ],
  },
  "resistance band romanian deadlift": {
    preferredIds: [],
    muscles: ["hamstrings", "glutes", "spine"],
    bandKeywords: [["stiff", "leg", "deadlift"], ["romanian", "deadlift"], ["deadlift"], ["good", "morning"]],
    cableKeywords: [["pull", "through"], ["deadlift"]],
    forbidden: ["squat", "curl", "press", "barbell"],
    motionType: "rdl",
    anchor: "Under Both Feet",
    attachment: "Handles (Shortened Grip)",
    muscle: "Hamstrings / Glutes",
    cues: [
      "Stand on the tube and grip low on the handles/tube so tension starts near knee height.",
      "Push hips straight back with soft knees and a flat back until you feel a hamstring stretch.",
      "Drive hips forward to stand tall and squeeze your glutes at lockout.",
    ],
  },
  "resistance band glute bridge": {
    preferredIds: [],
    muscles: ["glutes", "hamstrings"],
    bandKeywords: [["glute", "bridge"], ["hip", "thrust"], ["bridge"]],
    cableKeywords: [["glute", "bridge"], ["hip", "thrust"]],
    bodyweightFallback: [["glute", "bridge"], ["bridge"]],
    forbidden: ["side", "abduction", "mountain", "plank"],
    motionType: "glute-bridge",
    anchor: "Across Hips / Anchored by Hands",
    attachment: "Tube / Loop",
    muscle: "Glutes / Hamstrings",
    cues: [
      "Lie on your back with knees bent, feet flat, and pin the tube ends down beside your hips.",
      "Brace your core and drive through heels to lift hips until torso and thighs align.",
      "Squeeze glutes hard at the top for 1 second, then lower under control.",
    ],
  },
};

const GENERAL_ALIAS_MAP = {
  "push ups": "push up",
  "pushup": "push up",
  "pushups": "push up",
  "normal push ups": "push up",
  "incline push ups": "incline push up",
  "decline push ups": "decline push up",
  "diamond push ups": "diamond push up",
  "pike push ups": "pike push up",
  "chair dips": "bench dip",
  "tricep dips": "bench dip",
  "pull ups": "pull up",
  "chin ups": "chin up",
  "inverted rows": "inverted row",
  "bodyweight squats": "bodyweight squat",
  "squats": "bodyweight squat",
  "lunges": "lunge",
  "walking lunges": "walking lunge",
  "bulgarian split squats": "split squat",
  "glute bridges": "glute bridge",
  "plank": "front plank",
  "front plank": "front plank",
  "side plank": "side bridge",
  "plank shoulder taps": "shoulder tap",
  "hanging leg raises": "hanging leg raise",
  "superman hold": "superman",
  "dumbbell bench press": "dumbbell bench press",
  "dumbbell flyes": "dumbbell fly",
  "dumbbell shoulder press": "dumbbell shoulder press",
  "seated dumbbell shoulder press": "dumbbell seated shoulder press",
  "dumbbell bent over row": "dumbbell bent over row",
  "dumbbell bicep curls": "dumbbell biceps curl",
  "bicep curls": "dumbbell biceps curl",
  "hammer curls": "dumbbell hammer curl",
  "dumbbell tricep extension": "dumbbell triceps extension",
  "dumbbell goblet squat": "dumbbell goblet squat",
  "dumbbell romanian deadlift": "dumbbell romanian deadlift",
  "lateral raises": "dumbbell lateral raise",
};

const FREE_DB_ALIAS = {
  "push up": "pushups",
  "incline push up": "incline pushup",
  "decline push up": "decline pushup",
  "diamond push up": "close grip pushup",
  "pike push up": "pike pushup",
  "bench dip": "bench dips",
  "pull up": "pullups",
  "chin up": "chinup",
  "bodyweight squat": "bodyweight squat",
  "lunge": "bodyweight walking lunge",
  "glute bridge": "butt lift bridge",
  "front plank": "plank",
};

function stripTrailingPrescription(rawText = "") {
  return String(rawText)
    .replace(
      /\s*[-–:|]\s*\d+\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:s|sec|secs|min)?(?:\s+(?:each|per)\s+(?:side|leg|arm))?\s*$/i,
      ""
    )
    .replace(
      /\s+\d+\s*[x×]\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:s|sec|secs|min)?(?:\s+(?:each|per)\s+(?:side|leg|arm))?\s*$/i,
      ""
    )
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

function singularToken(tok) {
  if (tok.length > 3 && tok.endsWith("s") && !tok.endsWith("ss")) {
    return tok.slice(0, -1);
  }
  return tok;
}

function tokenize(str) {
  return normalizeExerciseName(str)
    .split(" ")
    .filter((t) => t.length > 1)
    .map(singularToken);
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
  const match = text.match(
    /^(.*?)\s*[-–:|]\s*(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?\s*(?:s|sec|secs|min)?(?:\s+(?:each|per)\s+(?:side|leg|arm))?)\s*$/i
  );

  if (match) {
    const name = match[1].trim();
    const sets = Math.min(8, Math.max(1, parseInt(match[2], 10) || 3));
    const repLabel = match[3].trim();
    const firstRepNum = parseInt(repLabel, 10) || 12;
    return { name, targetSets: sets, targetReps: firstRepNum, repLabel };
  }

  const altMatch = text.match(
    /^(.*?)\s+(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?(?:\s+(?:each|per)\s+(?:side|leg|arm))?)\s*$/i
  );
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

function inferBandSpec(rawNorm) {
  if (BAND_SPECS[rawNorm]) return BAND_SPECS[rawNorm];
  if (rawNorm.includes("pulldown") || rawNorm.includes("pull down")) return BAND_SPECS["resistance band lat pulldown"];
  if (rawNorm.includes("pushdown") || rawNorm.includes("push down")) return BAND_SPECS["resistance band tricep pushdown"];
  if (rawNorm.includes("row")) return BAND_SPECS["resistance band seated row"];
  if (rawNorm.includes("face pull")) return BAND_SPECS["resistance band face pulls"];
  if (rawNorm.includes("pull apart")) return BAND_SPECS["resistance band pull apart"];
  if (rawNorm.includes("fly")) return BAND_SPECS["resistance band chest fly"];
  if (rawNorm.includes("chest") || rawNorm.includes("bench")) return BAND_SPECS["resistance band chest press"];
  if (rawNorm.includes("hammer")) return BAND_SPECS["resistance band hammer curls"];
  if (rawNorm.includes("curl")) return BAND_SPECS["resistance band bicep curls"];
  if (rawNorm.includes("front raise")) return BAND_SPECS["resistance band front raise"];
  if (rawNorm.includes("lateral") || rawNorm.includes("raise")) return BAND_SPECS["resistance band lateral raises"];
  if (rawNorm.includes("overhead") && rawNorm.includes("tricep")) return BAND_SPECS["resistance band overhead tricep extension"];
  if (rawNorm.includes("shoulder") || rawNorm.includes("overhead")) return BAND_SPECS["resistance band shoulder press"];
  if (rawNorm.includes("deadlift") || rawNorm.includes("rdl")) return BAND_SPECS["resistance band romanian deadlift"];
  if (rawNorm.includes("bridge") || rawNorm.includes("hip thrust")) return BAND_SPECS["resistance band glute bridge"];
  if (rawNorm.includes("squat") || rawNorm.includes("lunge")) return BAND_SPECS["resistance band squats"];
  return {
    preferredIds: [],
    muscles: [],
    bandKeywords: [],
    cableKeywords: [],
    forbidden: ["barbell", "pullover", "smith"],
    motionType: "chest-press",
    anchor: "Door Anchor / Under Feet",
    attachment: "Handles",
    muscle: "Full Body",
    cues: [
      "Secure the resistance tube firmly before starting and adopt a stable stance.",
      "Move smoothly through a full range of motion without letting the band jerk.",
      "Control the lowering (eccentric) phase for 2–3 seconds on every rep.",
    ],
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

function resolveGifUrl(item) {
  if (!item) return null;
  const candidate = item.gifUrl || item.file;
  if (!candidate || typeof candidate !== "string") return null;
  if (candidate.startsWith("http")) return candidate;
  return `${GIF_DB_BASE}/${candidate.replace(/^\/+/, "")}`;
}

function hasForbiddenTerm(item, forbidden = []) {
  const hay = `${item.name || ""} ${item.slug || ""}`.toLowerCase();
  return forbidden.some((word) => hay.includes(word));
}

function matchByEquipmentAndKeywords(list, equipment, muscles, keywordGroups, forbidden) {
  if (!list?.length || !keywordGroups?.length) return null;

  const muscleSet = new Set((muscles || []).map((m) => m.toLowerCase()));
  const candidates = list.filter((item) => {
    if (String(item.equipment || "").toLowerCase() !== equipment) return false;
    if (hasForbiddenTerm(item, forbidden)) return false;
    if (muscleSet.size > 0) {
      const m = String(item.muscle || "").toLowerCase();
      const bp = String(item.bodyPart || "").toLowerCase();
      if (!muscleSet.has(m) && !muscleSet.has(bp)) return false;
    }
    return true;
  });

  for (const kwGroup of keywordGroups) {
    const reqTokens = kwGroup.map(singularToken);
    let best = null;
    let bestLen = Infinity;

    for (const item of candidates) {
      const itemTokens = tokenize(item.name || item.slug || "");
      const allPresent = reqTokens.every((req) => itemTokens.includes(req));
      if (allPresent && itemTokens.length < bestLen) {
        best = item;
        bestLen = itemTokens.length;
      }
    }
    if (best) return best;
  }

  return null;
}

function findBandGif(gifList, spec) {
  if (!gifList?.length || !spec) return null;

  // 1. Exact verified IDs from ExerciseGymGifsDB
  if (spec.preferredIds?.length) {
    const byId = new Map(gifList.map((item) => [item.id, item]));
    for (const id of spec.preferredIds) {
      if (byId.has(id)) {
        const hit = byId.get(id);
        return { item: hit, isNativeBand: hit.equipment === "band" };
      }
    }
  }

  // 2. Native resistance band GIFs matching muscle + movement
  const nativeBand = matchByEquipmentAndKeywords(
    gifList,
    "band",
    spec.muscles,
    spec.bandKeywords,
    spec.forbidden
  );
  if (nativeBand) return { item: nativeBand, isNativeBand: true };

  // 3. Biomechanically equivalent cable pulley human GIF (never barbell/lever/pullover)
  const cableRef = matchByEquipmentAndKeywords(
    gifList,
    "cable",
    spec.muscles,
    spec.cableKeywords,
    spec.forbidden
  );
  if (cableRef) return { item: cableRef, isNativeBand: false };

  // 4. Bodyweight equivalent for squats/glute bridges if neither band nor cable exists
  if (spec.bodyweightFallback?.length) {
    const bwRef = matchByEquipmentAndKeywords(
      gifList,
      "bodyweight",
      spec.muscles,
      spec.bodyweightFallback,
      spec.forbidden
    );
    if (bwRef) return { item: bwRef, isNativeBand: false };
  }

  return null;
}

function findGeneralGif(gifList, queryName) {
  if (!gifList?.length) return null;

  const rawNorm = normalizeExerciseName(queryName);
  const target = GENERAL_ALIAS_MAP[rawNorm] || rawNorm;
  const targetTokens = tokenize(target);
  if (!targetTokens.length) return null;

  const preferDumbbell = targetTokens.includes("dumbbell");
  const preferBarbell = targetTokens.includes("barbell");
  const preferCable = targetTokens.includes("cable");
  const preferBodyweight = !preferDumbbell && !preferBarbell && !preferCable;

  let bestItem = null;
  let bestScore = 0;

  for (const item of gifList) {
    const itemTokens = tokenize(item.name || "");
    if (!itemTokens.length) continue;

    const eq = String(item.equipment || "").toLowerCase();

    // Never match barbell/machine/smith for bodyweight queries
    if (preferBodyweight && ["barbell", "smith", "lever", "cable", "ez-bar", "sled"].includes(eq)) {
      continue;
    }
    if (preferDumbbell && eq !== "dumbbell") continue;
    if (preferBarbell && eq !== "barbell" && eq !== "ez-bar") continue;
    if (preferCable && eq !== "cable") continue;

    // Exact token equality (no broken startsWith matching)
    const exactOverlap = targetTokens.filter((t) => itemTokens.includes(t)).length;
    if (exactOverlap === 0) continue;

    let score = (exactOverlap * 2) / (targetTokens.length + itemTokens.length);
    if (itemTokens.join(" ") === targetTokens.join(" ")) score = 1.0;

    // Slight penalty for extra fluff variations (stability ball, bosu, female/male suffix)
    const lowerName = (item.name || "").toLowerCase();
    if (lowerName.includes("stability ball") || lowerName.includes("bosu") || lowerName.includes("exercise ball")) {
      score -= 0.15;
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestScore >= 0.6 ? bestItem : null;
}

function findFreeDbMatch(freeList, queryName) {
  if (!freeList?.length) return null;
  const rawNorm = normalizeExerciseName(queryName);
  const mapped = GENERAL_ALIAS_MAP[rawNorm] || rawNorm;
  const target = FREE_DB_ALIAS[mapped] || mapped;
  const targetTokens = tokenize(target);

  let bestItem = null;
  let bestScore = 0;

  for (const item of freeList) {
    const itemTokens = tokenize(item.name || "");
    if (!itemTokens.length) continue;
    const overlap = targetTokens.filter((t) => itemTokens.includes(t)).length;
    if (overlap === 0) continue;
    let score = (overlap * 2) / (targetTokens.length + itemTokens.length);
    if (itemTokens.join(" ") === targetTokens.join(" ")) score = 1.0;

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestScore >= 0.65 ? bestItem : null;
}

export async function findExerciseDemo(exerciseName) {
  const cleanQuery = stripTrailingPrescription(exerciseName) || exerciseName;
  const rawNorm = normalizeExerciseName(cleanQuery);
  const isBandOrTube = /\b(resistance\s+band|resistance\s+tube|band|tube)\b/.test(rawNorm);

  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${cleanQuery} proper form tutorial`
  )}`;

  const [gifList, freeList] = await Promise.all([loadGifDb(), loadFreeDb()]);

  if (isBandOrTube) {
    const spec = inferBandSpec(rawNorm);
    const bandHit = findBandGif(gifList, spec);
    const gifItem = bandHit?.item || null;
    const gifUrl = resolveGifUrl(gifItem);
    const isNativeBand = Boolean(bandHit?.isNativeBand);

    return {
      matchedName: gifItem
        ? isNativeBand
          ? gifItem.name
          : `${cleanQuery} (motion ref: ${gifItem.name})`
        : cleanQuery,
      gifUrl,
      isNativeBandGif: isNativeBand,
      isCableMotionRef: Boolean(gifItem && !isNativeBand),
      images: [],
      motionType: spec.motionType,
      bandSetup: {
        anchor: spec.anchor,
        attachment: spec.attachment,
        muscle: spec.muscle,
      },
      instructions: spec.cues,
      primaryMuscles: [spec.muscle],
      equipment: "resistance tube / band",
      youtubeUrl,
    };
  }

  const gifItem = findGeneralGif(gifList, cleanQuery);
  const freeMatch = findFreeDbMatch(freeList, cleanQuery);

  const gifUrl = resolveGifUrl(gifItem);
  const images =
    freeMatch?.images?.length > 0
      ? freeMatch.images.map((img) => `${FREE_DB_IMG_BASE}${img}`)
      : [];

  return {
    matchedName: gifItem?.name || freeMatch?.name || cleanQuery,
    gifUrl,
    isNativeBandGif: false,
    isCableMotionRef: false,
    images,
    motionType: null,
    bandSetup: null,
    instructions: freeMatch?.instructions?.length
      ? freeMatch.instructions
      : gifItem?.instructions || [],
    primaryMuscles: freeMatch?.primaryMuscles?.length
      ? freeMatch.primaryMuscles
      : gifItem?.muscle
      ? [gifItem.muscle]
      : [],
    equipment: gifItem?.equipment || freeMatch?.equipment || null,
    youtubeUrl,
  };
}