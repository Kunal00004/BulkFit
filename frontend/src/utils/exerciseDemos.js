const FREE_DB_JSON = "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/dist/exercises.json";
const FREE_DB_IMG_BASE = "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/";

let freeDbPromise = null;

// Exact verified names inside yuhonas/free-exercise-db
const ALIAS_MAP = {
  "push ups": "pushups",
  "pushup": "pushups",
  "normal push ups": "pushups",
  "incline push ups": "incline pushup",
  "decline push ups": "decline pushup",
  "diamond push ups": "close grip pushup",
  "pike push ups": "pike pushup",
  "chair dips": "bench dips",
  "tricep dips": "bench dips",
  "pull ups": "pullups",
  "chin ups": "chinup",
  "inverted rows": "inverted row",
  "bodyweight squats": "bodyweight squat",
  "squats": "bodyweight squat",
  "lunges": "bodyweight walking lunge",
  "walking lunges": "bodyweight walking lunge",
  "bulgarian split squats": "single leg squat",
  "glute bridges": "butt lift bridge",
  "plank": "plank",
  "front plank": "plank",
  "side plank": "side bridge",
  "plank shoulder taps": "plank",
  "hanging leg raises": "hanging leg raise",
  "superman hold": "superman",
  "wall handstand hold": "handstand pushups",
  "dumbbell bench press": "dumbbell bench press",
  "dumbbell flyes": "dumbbell flyes",
  "dumbbell shoulder press": "dumbbell shoulder press",
  "seated dumbbell shoulder press": "seated dumbbell press",
  "dumbbell bent over row": "bent over two dumbbell row",
  "dumbbell bicep curls": "dumbbell bicep curl",
  "bicep curls": "dumbbell bicep curl",
  "hammer curls": "hammer curls",
  "dumbbell tricep extension": "standing dumbbell triceps extension",
  "dumbbell goblet squat": "goblet squat",
  "dumbbell romanian deadlift": "romanian deadlift with dumbbells",
  "lateral raises": "side lateral raise",
  // Verified pure-band entries (NO barbells/benches)
  "resistance band pull apart": "band pull apart",
  "resistance band bicep curls": "biceps curl with bands",
  "resistance band lateral raises": "lateral raise with bands",
  "resistance band shoulder press": "shoulder press with bands",
};

// Only pure-band photos in free-exercise-db (excludes barbell+band rack photos)
const VERIFIED_PURE_BAND_PHOTOS = new Set([
  "band pull apart",
  "biceps curl with bands",
  "lateral raise with bands",
  "shoulder press with bands",
  "back flyes with bands",
]);

const BAND_LIBRARY = {
  "resistance band chest press": {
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

function inferBandFallback(rawNorm) {
  if (rawNorm.includes("pulldown") || rawNorm.includes("pull down")) {
    return BAND_LIBRARY["resistance band lat pulldown"];
  }
  if (rawNorm.includes("pushdown") || rawNorm.includes("push down")) {
    return BAND_LIBRARY["resistance band tricep pushdown"];
  }
  if (rawNorm.includes("row")) {
    return BAND_LIBRARY["resistance band seated row"];
  }
  if (rawNorm.includes("face pull") || rawNorm.includes("pull apart")) {
    return BAND_LIBRARY["resistance band face pulls"];
  }
  if (rawNorm.includes("fly")) {
    return BAND_LIBRARY["resistance band chest fly"];
  }
  if (rawNorm.includes("chest") || rawNorm.includes("bench")) {
    return BAND_LIBRARY["resistance band chest press"];
  }
  if (rawNorm.includes("curl")) {
    return BAND_LIBRARY["resistance band bicep curls"];
  }
  if (rawNorm.includes("lateral") || rawNorm.includes("raise")) {
    return BAND_LIBRARY["resistance band lateral raises"];
  }
  if (rawNorm.includes("shoulder") || rawNorm.includes("overhead") || rawNorm.includes("tricep")) {
    return BAND_LIBRARY["resistance band shoulder press"];
  }
  if (rawNorm.includes("deadlift") || rawNorm.includes("rdl") || rawNorm.includes("hinge")) {
    return BAND_LIBRARY["resistance band romanian deadlift"];
  }
  if (rawNorm.includes("bridge") || rawNorm.includes("hip thrust")) {
    return BAND_LIBRARY["resistance band glute bridge"];
  }
  if (rawNorm.includes("squat") || rawNorm.includes("lunge")) {
    return BAND_LIBRARY["resistance band squats"];
  }
  return {
    motionType: "chest-press",
    anchor: "Door Anchor / Under Feet",
    attachment: "Handles",
    muscle: "Full Body",
    cues: [
      "Secure the resistance tube firmly before starting and take a stable stance.",
      "Move smoothly through a full range of motion without letting the band jerk.",
      "Control the lowering (eccentric) phase for 2–3 seconds on every rep.",
    ],
  };
}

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

async function loadFreeDb() {
  if (!freeDbPromise) {
    freeDbPromise = fetch(FREE_DB_JSON)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => (Array.isArray(data) ? data : []))
      .catch(() => []);
  }
  return freeDbPromise;
}

function findVerifiedFreeMatch(list, queryName, { isBandOrTube = false, preferDumbbell = false, preferBodyOnly = false } = {}) {
  if (!list || !list.length) return null;

  const rawNorm = normalizeExerciseName(queryName);
  const target = ALIAS_MAP[rawNorm] || rawNorm;
  const targetTokens = target.split(" ").filter((t) => t.length > 1);

  let bestItem = null;
  let bestScore = 0;

  for (const item of list) {
    const itemName = normalizeExerciseName(item.name || "");
    if (!itemName) continue;

    const eq = String(item.equipment || "").toLowerCase();

    // Strict equipment guard for resistance tubes/bands
    if (isBandOrTube) {
      if (eq !== "bands" || !VERIFIED_PURE_BAND_PHOTOS.has(itemName)) {
        continue;
      }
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

    if (score > 0) {
      if (preferDumbbell && eq === "dumbbell") score += 0.12;
      if (preferBodyOnly && eq === "body only") score += 0.12;
      if (preferBodyOnly && ["barbell", "cable", "machine", "smith machine"].includes(eq)) {
        score -= 0.35;
      }
      if (preferDumbbell && ["barbell", "cable", "machine", "smith machine"].includes(eq)) {
        score -= 0.35;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestScore >= 0.58 ? bestItem : null;
}

export async function findExerciseDemo(exerciseName) {
  const cleanQuery = stripTrailingPrescription(exerciseName) || exerciseName;
  const rawNorm = normalizeExerciseName(cleanQuery);
  const isBandOrTube = /\b(resistance\s+band|resistance\s+tube|band|tube)\b/.test(rawNorm);
  const preferDumbbell = /\bdumbbell\b/.test(rawNorm);
  const preferBodyOnly =
    !isBandOrTube &&
    !preferDumbbell &&
    /\b(pushup|push up|plank|lunge|bodyweight|squat|dip|bridge|superman|pullup|pull up|chinup|chin up|inverted row)\b/.test(
      rawNorm
    );

  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${cleanQuery} proper form tutorial`
  )}`;

  const freeList = await loadFreeDb();
  const freeMatch = findVerifiedFreeMatch(freeList, cleanQuery, {
    isBandOrTube,
    preferDumbbell,
    preferBodyOnly,
  });

  const images =
    freeMatch?.images?.length > 0
      ? freeMatch.images.map((img) => `${FREE_DB_IMG_BASE}${img}`)
      : [];

  const bandEntry = isBandOrTube ? BAND_LIBRARY[rawNorm] || inferBandFallback(rawNorm) : null;

  const instructions = isBandOrTube
    ? bandEntry.cues
    : freeMatch?.instructions || [];

  const primaryMuscles =
    freeMatch?.primaryMuscles?.length > 0
      ? freeMatch.primaryMuscles
      : bandEntry?.muscle
      ? [bandEntry.muscle]
      : [];

  const equipment = isBandOrTube
    ? "resistance tube / band"
    : freeMatch?.equipment || null;

  return {
    matchedName: isBandOrTube ? cleanQuery : freeMatch?.name || cleanQuery,
    images,
    motionType: bandEntry?.motionType || null,
    bandSetup: bandEntry
      ? {
          anchor: bandEntry.anchor,
          attachment: bandEntry.attachment,
          muscle: bandEntry.muscle,
        }
      : null,
    instructions,
    primaryMuscles,
    equipment,
    youtubeUrl,
  };
}