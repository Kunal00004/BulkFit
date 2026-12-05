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
  "side plank": "plank",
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
};

// Only allow external images for band exercises whose dataset visuals are verified accurate
const VERIFIED_BAND_FREE_DB_EXACT = {
  "resistance band lateral raises": "lateral raise with bands",
  "resistance band side lateral raises": "lateral raise with bands",
  "resistance band shoulder press": "shoulder press with bands",
  "resistance band overhead press": "shoulder press with bands",
  "resistance band bicep curls": "biceps curl with bands",
  "resistance band curls": "biceps curl with bands",
  "resistance band squats": "squats with bands",
  "resistance band glute bridge": "butt lift bridge",
};

const BAND_SETUP_META = {
  "resistance band chest press": {
    anchor: "Door Anchor (Chest Height)",
    attachment: "Handles",
    muscle: "Chest",
  },
  "resistance band incline chest press": {
    anchor: "Door Anchor (Low / Knee Height)",
    attachment: "Handles",
    muscle: "Upper Chest",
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
  "resistance band bent over row": {
    anchor: "Under Both Feet",
    attachment: "Handles",
    muscle: "Back",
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
  "resistance band hammer curls": {
    anchor: "Under Both Feet",
    attachment: "Handles (Neutral Grip)",
    muscle: "Biceps / Brachialis",
  },
  "resistance band tricep pushdown": {
    anchor: "Door Anchor (Top of Door)",
    attachment: "Handles",
    muscle: "Triceps",
  },
  "resistance band overhead tricep extension": {
    anchor: "Under Feet or Low Door Anchor",
    attachment: "Handles",
    muscle: "Triceps",
  },
  "resistance band lateral raises": {
    anchor: "Under Feet",
    attachment: "Handles",
    muscle: "Shoulders",
  },
  "resistance band front raises": {
    anchor: "Under Both Feet",
    attachment: "Handles",
    muscle: "Front Delts",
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
  "resistance band romanian deadlift": {
    anchor: "Under Both Feet",
    attachment: "Handles",
    muscle: "Hamstrings / Glutes",
  },
  "resistance band glute bridge": {
    anchor: "Across Hips / Above Knees",
    attachment: "Tube / Loop",
    muscle: "Glutes",
  },
  "resistance band kickbacks": {
    anchor: "Low Door Anchor",
    attachment: "Ankle Straps",
    muscle: "Glutes",
  },
};

const BAND_FORM_CUES = {
  "resistance band chest press": [
    "Anchor the resistance tube behind you at chest height using a door anchor or sturdy post, and grab the handles.",
    "Step forward into a staggered stance with a slight forward lean, core braced, and press the handles forward until arms extend.",
    "Control the return slowly for 2–3 seconds while keeping tension on the tube."
  ],
  "resistance band incline chest press": [
    "Fix the door anchor near the bottom of the door, step forward facing away, and hold the handles at upper-chest level.",
    "Press upward and slightly forward at a 45-degree angle until elbows extend.",
    "Lower back down slowly with control without letting your elbows drop too far behind your torso."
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
  "resistance band bent over row": [
    "Stand on the center of the tube with feet hip-width apart, hinge your hips back with a flat spine, and hold the handles.",
    "Pull the handles toward your waist while driving your elbows back and squeezing your lats.",
    "Lower your arms slowly under tension without jerking your torso."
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
  "resistance band hammer curls": [
    "Stand on the resistance tube and hold the handles with palms facing each other (neutral grip).",
    "Keep elbows locked at your sides and curl the handles upward toward your shoulders.",
    "Lower under control back to full extension."
  ],
  "resistance band tricep pushdown": [
    "Anchor the tube at the top of a door and grab the handles with elbows tucked close to your ribs.",
    "Extend your forearms downward until your elbows lock out, squeezing your triceps at the bottom.",
    "Let your forearms come back up smoothly without letting your elbows drift forward."
  ],
  "resistance band overhead tricep extension": [
    "Anchor the tube under your feet (or low door anchor behind you) and hold the handles behind your head with elbows pointing up.",
    "Keep upper arms stationary and extend your forearms straight overhead until elbows lock out.",
    "Lower the handles back behind your head slowly for a deep tricep stretch."
  ],
  "resistance band lateral raises": [
    "Stand on the tube with feet shoulder-width apart and hold the handles at your sides with a slight elbow bend.",
    "Raise your arms out to the sides up to shoulder height, leading with your elbows and keeping shoulders down.",
    "Lower back down slowly with control—avoid shrugging or jerking."
  ],
  "resistance band front raises": [
    "Stand on the tube with feet shoulder-width apart and hold the handles in front of your thighs with palms facing down.",
    "Raise both arms straight forward up to shoulder level while keeping your core tight.",
    "Lower back down slowly without leaning back."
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
  "resistance band romanian deadlift": [
    "Stand on the resistance tube with feet hip-width apart and hold the handles at thigh level with a flat back.",
    "Push your hips straight back with a slight knee bend until you feel a strong hamstring stretch.",
    "Drive hips forward and squeeze glutes to return upright."
  ],
  "resistance band glute bridge": [
    "Lie on your back with knees bent and feet flat; secure the band/tube across your hip crease or around thighs.",
    "Brace your core and drive through your heels to lift hips until torso and thighs align, squeezing glutes at the top.",
    "Lower hips back down smoothly without over-arching the lower back."
  ],
  "resistance band kickbacks": [
    "Attach the ankle strap to one ankle and connect it to a low door anchor, facing the door for support.",
    "Keep your core braced and kick your leg straight back, squeezing your glute at the top.",
    "Return your leg slowly without letting the weight stack/band pull your hips out of alignment."
  ],
};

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

function findExactMatch(list, exactNormTitle) {
  if (!list || !list.length || !exactNormTitle) return null;
  for (const item of list) {
    const itemName = normalizeExerciseName(item.name || item.title || "");
    if (itemName === exactNormTitle) return item;
  }
  return null;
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
  const isStandardPlank = rawNorm === "plank" || rawNorm === "front plank";
  const isSidePlank = rawNorm === "side plank";

  const youtubeUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${cleanQuery} exercise proper form tutorial`
  )}`;

  const [gifList, freeList] = await Promise.all([loadGifDb(), loadFreeDb()]);

  let gifMatch = null;
  let freeMatch = null;

  if (isBandOrTube) {
    // Only use external visual if explicitly verified for that exact band movement
    const verifiedExact = VERIFIED_BAND_FREE_DB_EXACT[rawNorm];
    if (verifiedExact) {
      freeMatch = findExactMatch(freeList, verifiedExact);
    }
  } else if (isStandardPlank) {
    // free-exercise-db's "Plank" image is an erroneous side-plank on a bench, so skip it
    freeMatch = null;
  } else {
    gifMatch = findBestMatch(gifList, cleanQuery);
    freeMatch = findBestMatch(freeList, cleanQuery);
  }

  const gifUrl = resolveGifUrl(gifMatch);
  const images =
    freeMatch?.images?.length > 0
      ? freeMatch.images.map((img) => `${FREE_DB_IMG_BASE}${img}`)
      : [];

  const bandMeta = isBandOrTube
    ? BAND_SETUP_META[rawNorm] || {
        anchor: "Door Anchor / Under Feet",
        attachment: "Handles",
        muscle: null,
      }
    : null;

  const setupGuide = isBandOrTube
    ? {
        title: "Tube Setup",
        field1Label: "Anchor Point",
        field1Value: bandMeta.anchor,
        field2Label: "Attachment",
        field2Value: bandMeta.attachment,
      }
    : isStandardPlank
    ? {
        title: "Position Setup",
        field1Label: "Surface",
        field1Value: "Floor / Exercise Mat",
        field2Label: "Support",
        field2Value: "Forearms & Toes (Prone)",
      }
    : null;

  const matchedBaseName = freeMatch?.name || gifMatch?.name || cleanQuery;
  const displayMatchedName = isBandOrTube
    ? matchedBaseName.toLowerCase() === cleanQuery.toLowerCase()
      ? cleanQuery
      : `${cleanQuery} (ref: ${matchedBaseName})`
    : isSidePlank
    ? "Side Plank"
    : matchedBaseName;

  const instructions = isBandOrTube
    ? BAND_FORM_CUES[rawNorm] || [
        "Secure the resistance tube at the recommended anchor height and check tension before starting.",
        "Keep your core braced and perform controlled reps without letting the band snap back.",
        "Pause briefly at peak contraction for maximum muscle engagement.",
      ]
    : isStandardPlank
    ? [
        "Get into a prone position on the floor, supporting your weight on your forearms and toes with elbows directly under shoulders.",
        "Keep your body in a straight line from head to heels—brace your abs and squeeze your glutes without letting hips sag.",
        "Breathe steadily and hold the position for the target duration.",
      ]
    : isSidePlank
    ? [
        "Lie on your side with legs extended and prop your upper body up on one forearm directly beneath your shoulder.",
        "Lift your hips off the floor so your body forms a straight diagonal line from head to feet.",
        "Hold steady with core braced, then switch sides.",
      ]
    : freeMatch?.instructions || [];

  const primaryMuscles =
    freeMatch?.primaryMuscles?.length > 0
      ? freeMatch.primaryMuscles
      : bandMeta?.muscle
      ? [bandMeta.muscle]
      : isStandardPlank || isSidePlank
      ? ["abdominals"]
      : [];

  const equipment = isBandOrTube
    ? "resistance tube / band"
    : isStandardPlank || isSidePlank
    ? "body only"
    : freeMatch?.equipment || null;

  return {
    matchedName: displayMatchedName,
    gifUrl,
    images,
    instructions,
    primaryMuscles,
    equipment,
    setupGuide,
    youtubeUrl,
  };
}