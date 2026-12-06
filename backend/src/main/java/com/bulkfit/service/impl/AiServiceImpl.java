package com.bulkfit.service.impl;

import com.bulkfit.dto.AiCoachRequest;
import com.bulkfit.dto.AiCoachResponse;
import com.bulkfit.dto.DetectedItem;
import com.bulkfit.dto.MultiFoodScanResponse;
import com.bulkfit.entity.AiPlan;
import com.bulkfit.entity.User;
import com.bulkfit.exception.AiServiceException;
import com.bulkfit.exception.BadRequestException;
import com.bulkfit.repository.AiPlanRepository;
import com.bulkfit.service.AiService;
import com.bulkfit.service.NutritionCalculator;
import com.bulkfit.service.UserService;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiServiceImpl implements AiService {

    private static final Duration AI_TIMEOUT = Duration.ofSeconds(45);

    private static final List<String> GEMINI_VISION_MODELS = List.of(
            "gemini-3.5-flash-lite",
            "gemini-3.1-flash-lite",
            "gemini-2.5-flash-lite",
            "gemini-2.5-flash"
    );

    private static final List<String> GEMINI_TEXT_FALLBACK_MODELS = List.of(
            "gemini-3.5-flash-lite",
            "gemini-2.5-flash-lite"
    );

    private static final List<String> GROQ_TEXT_MODELS = List.of(
            "openai/gpt-oss-20b",
            "llama-3.3-70b-versatile"
    );

    private final UserService userService;
    private final NutritionCalculator nutritionCalculator;
    private final AiPlanRepository aiPlanRepository;

    private final ObjectMapper objectMapper = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    private final WebClient webClient = WebClient.builder()
            .codecs(configurer -> configurer.defaultCodecs().maxInMemorySize(10 * 1024 * 1024))
            .build();

    @Value("${bulkfit.ai.groq.apiKey:}")
    private String groqApiKey;

    @Value("${bulkfit.ai.gemini.apiKey:}")
    private String geminiApiKey;

    @Override
    public MultiFoodScanResponse scanFoodImage(MultipartFile image) {
        if (image == null || image.isEmpty()) {
            throw new BadRequestException("Please upload an image of the food");
        }

        String base64Image;
        String contentType = image.getContentType();
        String mimeType = (contentType != null && contentType.startsWith("image/"))
                ? contentType
                : "image/jpeg";

        try {
            base64Image = Base64.getEncoder().encodeToString(image.getBytes());
        } catch (IOException e) {
            throw new BadRequestException("Could not read the uploaded image");
        }

        String prompt = """
                You are an advanced nutrition vision assistant for BulkFit.
                Analyze this food photo and identify ALL distinct food items or ingredients visible.
                For each item, estimate its portion/weight in grams and provide ACCURATE nutrition facts per 100g.
                DO NOT return 0 for macros unless genuinely 0 (like water).
                Return ONLY a valid JSON object in EXACTLY this shape:
                {
                  "items": [
                    {
                      "foodName": "string",
                      "estimatedWeightGrams": number,
                      "caloriesPer100g": number,
                      "proteinPer100g": number,
                      "carbsPer100g": number,
                      "fatPer100g": number,
                      "confidence": number between 0.0 and 1.0
                    }
                  ],
                  "scanSummaryNote": "short 1 sentence description of the entire meal"
                }
                """;

        Map<String, Object> geminiRequestBody = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(
                                Map.of("text", prompt),
                                Map.of("inline_data", Map.of(
                                        "mime_type", mimeType,
                                        "data", base64Image
                                ))
                        ))
                ),
                "generationConfig", Map.of(
                        "responseMimeType", "application/json",
                        "temperature", 0.2
                )
        );

        JsonNode json = callGeminiForJsonWithFallback(GEMINI_VISION_MODELS, geminiRequestBody);

        List<DetectedItem> detectedItems = new ArrayList<>();
        if (json.has("items") && json.get("items").isArray()) {
            for (JsonNode itemNode : json.get("items")) {
                detectedItems.add(DetectedItem.builder()
                        .foodName(textOrDefault(itemNode, "foodName", "Unknown Food"))
                        .estimatedWeightGrams(numberOrDefault(itemNode, "estimatedWeightGrams", 100.0))
                        .caloriesPer100g(numberOrDefault(itemNode, "caloriesPer100g", 0.0))
                        .proteinPer100g(numberOrDefault(itemNode, "proteinPer100g", 0.0))
                        .carbsPer100g(numberOrDefault(itemNode, "carbsPer100g", 0.0))
                        .fatPer100g(numberOrDefault(itemNode, "fatPer100g", 0.0))
                        .confidence(numberOrDefault(itemNode, "confidence", 0.9))
                        .build());
            }
        }

        return MultiFoodScanResponse.builder()
                .items(detectedItems)
                .scanSummaryNote(textOrDefault(json, "scanSummaryNote", "Meal analyzed successfully."))
                .build();
    }

    @Override
    @Transactional
    public AiCoachResponse generateWorkoutPlan(AiCoachRequest request) {
        User user = userService.getCurrentUserEntity();
        AiCoachResponse existing = loadExistingPlan(user);

        double calorieGoal = nutritionCalculator.calculateGoalCalorieTarget(user, request.getGoal());
        double proteinGoal = nutritionCalculator.calculateGoalProteinTargetGrams(user, request.getGoal());

        JsonNode workoutJson = requestWorkoutPlanJson(user, request);
        List<AiCoachResponse.WorkoutDay> workoutDays = parseWorkoutDays(workoutJson);
        String summary = textOrDefault(workoutJson, "summary",
                "Here is your personalized 7-day workout split tailored to your equipment and goal.");

        AiCoachResponse merged = AiCoachResponse.builder()
                .summary(summary)
                .dailyCalorieTarget(existing != null && existing.getDailyCalorieTarget() != null
                        ? existing.getDailyCalorieTarget() : calorieGoal)
                .dailyProteinTargetGrams(existing != null && existing.getDailyProteinTargetGrams() != null
                        ? existing.getDailyProteinTargetGrams() : proteinGoal)
                .goal(request.getGoal())
                .dietPreference(existing != null && existing.getDietPreference() != null
                        ? existing.getDietPreference() : request.getDietPreference())
                .workoutStyle(request.getWorkoutStyle())
                .weeklyWorkoutPlan(workoutDays)
                .weeklyMealPlan(existing != null && existing.getWeeklyMealPlan() != null
                        ? existing.getWeeklyMealPlan() : List.of())
                .build();

        savePlan(user, merged);
        return merged;
    }

    @Override
    @Transactional
    public AiCoachResponse generateMealPlan(AiCoachRequest request) {
        User user = userService.getCurrentUserEntity();
        AiCoachResponse existing = loadExistingPlan(user);

        double calorieGoal = nutritionCalculator.calculateGoalCalorieTarget(user, request.getGoal());
        double proteinGoal = nutritionCalculator.calculateGoalProteinTargetGrams(user, request.getGoal());

        JsonNode mealJson = requestMealPlanJson(user, request, calorieGoal, proteinGoal);
        List<AiCoachResponse.MealDay> mealDays = parseMealDays(mealJson);
        String summary = textOrDefault(mealJson, "summary",
                "Here is your personalized 7-day meal plan built for your calorie and protein targets.");

        AiCoachResponse merged = AiCoachResponse.builder()
                .summary(summary)
                .dailyCalorieTarget(numberOrDefault(mealJson, "dailyCalorieTarget", calorieGoal))
                .dailyProteinTargetGrams(numberOrDefault(mealJson, "dailyProteinTargetGrams", proteinGoal))
                .goal(request.getGoal())
                .dietPreference(request.getDietPreference())
                .workoutStyle(existing != null && existing.getWorkoutStyle() != null
                        ? existing.getWorkoutStyle() : request.getWorkoutStyle())
                .weeklyWorkoutPlan(existing != null && existing.getWeeklyWorkoutPlan() != null
                        ? existing.getWeeklyWorkoutPlan() : List.of())
                .weeklyMealPlan(mealDays)
                .build();

        savePlan(user, merged);
        return merged;
    }

    @Override
    @Transactional
    public AiCoachResponse generateCoachingPlan(AiCoachRequest request) {
        User user = userService.getCurrentUserEntity();
        double calorieGoal = nutritionCalculator.calculateGoalCalorieTarget(user, request.getGoal());
        double proteinGoal = nutritionCalculator.calculateGoalProteinTargetGrams(user, request.getGoal());

        JsonNode workoutJson = requestWorkoutPlanJson(user, request);
        JsonNode mealJson = requestMealPlanJson(user, request, calorieGoal, proteinGoal);

        List<AiCoachResponse.WorkoutDay> workoutDays = parseWorkoutDays(workoutJson);
        List<AiCoachResponse.MealDay> mealDays = parseMealDays(mealJson);

        String summary = textOrDefault(workoutJson, "summary",
                textOrDefault(mealJson, "summary", "Here is your personalized 7-day workout and meal plan."));

        AiCoachResponse combined = AiCoachResponse.builder()
                .summary(summary)
                .dailyCalorieTarget(numberOrDefault(mealJson, "dailyCalorieTarget", calorieGoal))
                .dailyProteinTargetGrams(numberOrDefault(mealJson, "dailyProteinTargetGrams", proteinGoal))
                .goal(request.getGoal())
                .dietPreference(request.getDietPreference())
                .workoutStyle(request.getWorkoutStyle())
                .weeklyWorkoutPlan(workoutDays)
                .weeklyMealPlan(mealDays)
                .build();

        savePlan(user, combined);
        return combined;
    }

    private JsonNode requestWorkoutPlanJson(User user, AiCoachRequest request) {
        String equipmentRule = buildEquipmentRule(request.getWorkoutStyle());

        String prompt = String.format("""
                Return ONLY a valid JSON object matching this exact schema (no markdown, no extra text):
                {
                  "summary": "2 sentence motivating workout coach intro",
                  "weeklyWorkoutPlan": [
                    {
                      "day": "Monday",
                      "focus": "Push (Chest, Shoulders & Triceps)",
                      "exercises": [
                        "Push-Ups - 4x12",
                        "Resistance Band Chest Press - 4x12",
                        "Incline Push-Ups - 3x12",
                        "Resistance Band Shoulder Press - 3x12",
                        "Resistance Band Lateral Raises - 3x15",
                        "Resistance Band Tricep Pushdown - 3x12"
                      ],
                      "restDay": false
                    }
                  ]
                }

                Client Profile:
                - Weight: %.1f kg | Height: %.1f cm | Age: %d | Gender: %s
                - Goal: %s | Workout Style: %s

                Strict Rules:
                - weeklyWorkoutPlan MUST contain exactly 7 days (Monday through Sunday).
                - Schedule 5 or 6 training days (e.g., Push/Pull/Legs or Upper/Lower/PPL) and 1 or 2 rest days.
                - CRITICAL: Every non-rest training day MUST include 5 to 6 exercises (NEVER 3 or 4). Order compound exercises first, then isolation accessories.
                - %s
                - Format EVERY exercise strictly as "Exercise Name - SETSxREPS" (e.g. "Resistance Band Lat Pulldown - 4x12", "Plank - 3x45s").
                - For rest days, set "restDay": true, "focus": "Rest & Recovery", and "exercises": [].
                """,
                user.getCurrentWeightKg(),
                user.getHeightCm(),
                user.getAge(),
                user.getGender() != null ? user.getGender() : "Not specified",
                request.getGoal(),
                request.getWorkoutStyle(),
                equipmentRule
        );

        return callTextAiForJsonWithFallback(
                "You are an expert strength and hypertrophy coach API. Output strictly valid JSON only.",
                prompt,
                3200
        );
    }

    private JsonNode requestMealPlanJson(User user, AiCoachRequest request, double calorieGoal, double proteinGoal) {
        String prompt = String.format("""
                Return ONLY a valid JSON object matching this exact schema (no markdown, no extra text):
                {
                  "summary": "2 sentence nutrition coach intro matching the diet preference and goal",
                  "dailyCalorieTarget": %.0f,
                  "dailyProteinTargetGrams": %.0f,
                  "weeklyMealPlan": [
                    {
                      "day": "Monday",
                      "meals": [
                        { "mealType": "Breakfast", "description": "Oats with milk, peanut butter and banana", "estimatedCalories": 650 },
                        { "mealType": "Lunch", "description": "Paneer bhurji, 2 rotis, dal and rice", "estimatedCalories": 800 },
                        { "mealType": "Snacks", "description": "Roasted chana, peanuts and banana milkshake", "estimatedCalories": 550 },
                        { "mealType": "Dinner", "description": "Soya chunks pulao with curd and salad", "estimatedCalories": 700 }
                      ]
                    }
                  ]
                }

                Client Profile:
                - Weight: %.1f kg | Height: %.1f cm | Age: %d | Gender: %s
                - Goal: %s | Strict Diet Preference: %s
                - Exact Daily Targets: %.0f kcal | %.0f g protein

                Strict Rules:
                - weeklyMealPlan MUST contain exactly 7 days (Monday through Sunday).
                - Each day MUST have 4 meals: Breakfast, Lunch, Snacks, Dinner.
                - STRICT DIET RULE: Follow "%s" 100%% (e.g. Veg = NO meat/fish/eggs; Vegan = NO dairy/eggs/meat; Eggetarian = veg + eggs only, NO meat/fish; Non-Veg = include lean chicken/eggs/fish + veg).
                - Use practical, everyday high-protein Indian & home-friendly foods.
                - Keep each meal description concise (6 to 12 words).
                - Each day's total estimatedCalories should be within +/- 100 kcal of %.0f kcal.
                """,
                calorieGoal,
                proteinGoal,
                user.getCurrentWeightKg(),
                user.getHeightCm(),
                user.getAge(),
                user.getGender() != null ? user.getGender() : "Not specified",
                request.getGoal(),
                request.getDietPreference(),
                calorieGoal,
                proteinGoal,
                request.getDietPreference(),
                calorieGoal
        );

        return callTextAiForJsonWithFallback(
                "You are an expert sports nutritionist API. Output strictly valid JSON only.",
                prompt,
                3200
        );
    }

    private String buildEquipmentRule(String workoutStyle) {
        String styleLower = workoutStyle != null ? workoutStyle.toLowerCase() : "";
        if (styleLower.contains("resistance") && styleLower.contains("dumbbell")) {
            return "STRICT EQUIPMENT RULE: Use ONLY resistance tubes/bands (door anchor, handles, ankle straps), dumbbells, and bodyweight exercises. Prefer these exact names where fitting: Resistance Band Chest Press, Resistance Band Chest Fly, Resistance Band Lat Pulldown, Resistance Band Seated Row, Resistance Band Face Pulls, Resistance Band Pull Apart, Resistance Band Tricep Pushdown, Resistance Band Overhead Tricep Extension, Resistance Band Bicep Curls, Resistance Band Hammer Curls, Resistance Band Lateral Raises, Resistance Band Shoulder Press, Resistance Band Squats, Resistance Band Romanian Deadlift, Resistance Band Glute Bridge, Push-Ups, Incline Push-Ups, Decline Push-Ups, Dumbbell Bench Press, Dumbbell Shoulder Press, Dumbbell Bent Over Row, Dumbbell Goblet Squat, Dumbbell Bicep Curls, Hammer Curls, Lunges, Bulgarian Split Squats, Plank. NEVER suggest barbells or gym machines.";
        } else if (styleLower.contains("resistance")) {
            return "STRICT EQUIPMENT RULE: Use ONLY resistance tube/band exercises (door anchor, handles, ankle straps) and bodyweight exercises. Pick from these exact names: Resistance Band Chest Press, Resistance Band Chest Fly, Resistance Band Lat Pulldown, Resistance Band Seated Row, Resistance Band Face Pulls, Resistance Band Pull Apart, Resistance Band Shoulder Press, Resistance Band Lateral Raises, Resistance Band Front Raise, Resistance Band Bicep Curls, Resistance Band Hammer Curls, Resistance Band Tricep Pushdown, Resistance Band Overhead Tricep Extension, Resistance Band Squats, Resistance Band Romanian Deadlift, Resistance Band Glute Bridge, Push-Ups, Incline Push-Ups, Decline Push-Ups, Diamond Push-Ups, Pike Push-Ups, Chair Dips, Lunges, Bulgarian Split Squats, Plank, Side Plank, Superman Hold. NEVER suggest dumbbells, barbells, or gym machines.";
        } else if (styleLower.contains("bodyweight")) {
            return "STRICT EQUIPMENT RULE: Use ONLY zero-equipment bodyweight exercises (Push-Ups, Incline Push-Ups, Decline Push-Ups, Diamond Push-Ups, Pike Push-Ups, Chair Dips, Inverted Rows, Pull-Ups, Bodyweight Squats, Bulgarian Split Squats, Lunges, Glute Bridges, Plank, Side Plank, Superman Hold). NEVER suggest dumbbells, bands, barbells, or machines.";
        } else if (styleLower.contains("dumbbell")) {
            return "STRICT EQUIPMENT RULE: Use ONLY dumbbell and bodyweight exercises (Dumbbell Bench Press, Dumbbell Flyes, Dumbbell Shoulder Press, Lateral Raises, Dumbbell Bent Over Row, Dumbbell Bicep Curls, Hammer Curls, Dumbbell Tricep Extension, Dumbbell Goblet Squat, Dumbbell Romanian Deadlift, Lunges, Push-Ups, Plank). NEVER suggest barbells or gym machines.";
        } else {
            return "Use standard gym equipment (barbells, dumbbells, cables, machines) appropriate for hypertrophy.";
        }
    }

    private JsonNode callTextAiForJsonWithFallback(String systemPrompt, String userPrompt, int maxTokens) {
        AiServiceException lastException = null;

        if (groqApiKey != null && !groqApiKey.isBlank()) {
            for (String model : GROQ_TEXT_MODELS) {
                try {
                    String rawText = callGroqModel(model, systemPrompt, userPrompt, maxTokens);
                    return extractJson(rawText);
                } catch (AiServiceException e) {
                    log.warn("Groq model '{}' failed ({}). Trying next fallback...", model, e.getMessage());
                    lastException = e;
                }
            }
        }

        if (geminiApiKey != null && !geminiApiKey.isBlank()) {
            Map<String, Object> geminiBody = Map.of(
                    "contents", List.of(
                            Map.of("parts", List.of(
                                    Map.of("text", systemPrompt + "\n\n" + userPrompt)
                            ))
                    ),
                    "generationConfig", Map.of(
                            "responseMimeType", "application/json",
                            "temperature", 0.5
                    )
            );
            try {
                return callGeminiForJsonWithFallback(GEMINI_TEXT_FALLBACK_MODELS, geminiBody);
            } catch (AiServiceException e) {
                log.warn("Gemini text fallback also failed: {}", e.getMessage());
                lastException = e;
            }
        }

        throw lastException != null
                ? lastException
                : new AiServiceException("AI coaching service is currently unavailable. Please try again in a moment.");
    }

    private String callGroqModel(String model, String systemPrompt, String userPrompt, int maxTokens) {
        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("model", model);
        requestBody.put("max_tokens", maxTokens);
        requestBody.put("response_format", Map.of("type", "json_object"));
        requestBody.put("temperature", 0.5);
        if (model.startsWith("openai/gpt-oss")) {
            requestBody.put("reasoning_effort", "low");
        }
        requestBody.put("messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", userPrompt)
        ));

        try {
            JsonNode response = webClient.post()
                    .uri("https://api.groq.com/openai/v1/chat/completions")
                    .header("Authorization", "Bearer " + groqApiKey.trim())
                    .header("Content-Type", "application/json")
                    .bodyValue(requestBody)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .timeout(AI_TIMEOUT)
                    .block();

            if (response == null) {
                throw new AiServiceException("AI returned an empty response.");
            }

            JsonNode textNode = response.path("choices").path(0).path("message").path("content");
            if (textNode.isMissingNode() || textNode.asText().isBlank()) {
                throw new AiServiceException("AI did not return a usable result.");
            }
            return textNode.asText();

        } catch (WebClientResponseException e) {
            log.error("Groq ({}) rejected request (status {}): {}", model, e.getStatusCode(), e.getResponseBodyAsString());
            throw new AiServiceException("AI coach is temporarily unavailable. Please try again in a moment.", e);
        } catch (AiServiceException e) {
            throw e;
        } catch (Exception e) {
            log.error("Groq ({}) API call failed", model, e);
            throw new AiServiceException("Failed to reach the AI coaching service. Please try again.", e);
        }
    }

    private JsonNode callGeminiForJsonWithFallback(List<String> models, Map<String, Object> requestBody) {
        if (geminiApiKey == null || geminiApiKey.isBlank()) {
            throw new AiServiceException("Gemini AI service is not configured.");
        }

        AiServiceException lastException = null;
        for (String model : models) {
            try {
                String rawText = callGoogleGemini(model, requestBody);
                log.debug("Raw Gemini response from {}: {}", model, rawText);
                return extractJson(rawText);
            } catch (AiServiceException e) {
                log.warn("Gemini model '{}' failed ({}). Trying next fallback model...", model, e.getMessage());
                lastException = e;
            }
        }
        throw lastException != null
                ? lastException
                : new AiServiceException("All Gemini AI models are currently busy. Please try again in a moment.");
    }

    private String callGoogleGemini(String model, Map<String, Object> requestBody) {
        try {
            JsonNode response = webClient.post()
                    .uri("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + geminiApiKey.trim())
                    .header("Content-Type", "application/json")
                    .bodyValue(requestBody)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .timeout(AI_TIMEOUT)
                    .block();

            if (response == null) {
                throw new AiServiceException("Gemini AI returned an empty response.");
            }

            return extractGeminiText(response);

        } catch (WebClientResponseException e) {
            log.error("Gemini ({}) rejected request (status {}): {}", model, e.getStatusCode(), e.getResponseBodyAsString());
            throw new AiServiceException("AI service is temporarily busy. Please try again in a moment.", e);
        } catch (AiServiceException e) {
            throw e;
        } catch (Exception e) {
            log.error("Gemini API call failed for model {}", model, e);
            throw new AiServiceException("Failed to reach the Gemini AI service. Please try again.", e);
        }
    }

    private String extractGeminiText(JsonNode response) {
        JsonNode parts = response.path("candidates").path(0).path("content").path("parts");
        if (!parts.isArray() || parts.isEmpty()) {
            throw new AiServiceException("AI did not return a usable result.");
        }

        StringBuilder nonThoughtText = new StringBuilder();
        StringBuilder fallbackText = new StringBuilder();

        for (JsonNode part : parts) {
            String text = part.path("text").asText("");
            if (text.isBlank()) continue;
            if (!part.path("thought").asBoolean(false)) {
                nonThoughtText.append(text);
            } else {
                fallbackText.append(text);
            }
        }

        String result = nonThoughtText.length() > 0 ? nonThoughtText.toString() : fallbackText.toString();
        if (result.isBlank()) {
            throw new AiServiceException("AI did not return a usable result.");
        }
        return result;
    }

    private JsonNode extractJson(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            throw new AiServiceException("AI returned empty text.");
        }

        String cleaned = rawText
                .replaceAll("(?s)<think>.*?</think>", "")
                .replaceAll("(?s)```json\\s*", "")
                .replaceAll("(?s)```\\s*", "")
                .trim();

        int firstBrace = cleaned.indexOf('{');
        int lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace != -1 && lastBrace != -1 && lastBrace > firstBrace) {
            cleaned = cleaned.substring(firstBrace, lastBrace + 1);
        }

        try {
            return objectMapper.readTree(cleaned);
        } catch (Exception ex) {
            log.error("Failed to parse AI JSON. Raw text: {}", rawText, ex);
            throw new AiServiceException("AI response could not be parsed. Please try again.", ex);
        }
    }

    private List<AiCoachResponse.WorkoutDay> parseWorkoutDays(JsonNode json) {
        try {
            JsonNode node = json.path("weeklyWorkoutPlan");
            if (!node.isArray() || node.isEmpty()) {
                throw new AiServiceException("AI did not return a valid workout split. Please try again.");
            }
            List<AiCoachResponse.WorkoutDay> days = objectMapper.convertValue(
                    node,
                    objectMapper.getTypeFactory().constructCollectionType(List.class, AiCoachResponse.WorkoutDay.class)
            );
            return days != null ? days : List.of();
        } catch (AiServiceException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to map workout plan JSON: {}", json, e);
            throw new AiServiceException("AI returned an unexpected workout format. Please try again.", e);
        }
    }

    private List<AiCoachResponse.MealDay> parseMealDays(JsonNode json) {
        try {
            JsonNode node = json.path("weeklyMealPlan");
            if (!node.isArray() || node.isEmpty()) {
                throw new AiServiceException("AI did not return a valid meal plan. Please try again.");
            }
            List<AiCoachResponse.MealDay> days = objectMapper.convertValue(
                    node,
                    objectMapper.getTypeFactory().constructCollectionType(List.class, AiCoachResponse.MealDay.class)
            );
            return days != null ? days : List.of();
        } catch (AiServiceException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to map meal plan JSON: {}", json, e);
            throw new AiServiceException("AI returned an unexpected meal format. Please try again.", e);
        }
    }

    private AiCoachResponse loadExistingPlan(User user) {
        Optional<AiPlan> saved = aiPlanRepository.findByUser(user);
        if (saved.isEmpty() || saved.get().getPlanJsonData() == null || saved.get().getPlanJsonData().isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(saved.get().getPlanJsonData(), AiCoachResponse.class);
        } catch (Exception e) {
            log.warn("Could not deserialize existing AI plan for user {}: {}", user.getId(), e.getMessage());
            return null;
        }
    }

    private void savePlan(User user, AiCoachResponse plan) {
        try {
            String cleanJson = objectMapper.writeValueAsString(plan);
            AiPlan existingPlan = aiPlanRepository.findByUser(user).orElse(new AiPlan());
            existingPlan.setUser(user);
            existingPlan.setPlanJsonData(cleanJson);
            aiPlanRepository.save(existingPlan);
        } catch (Exception e) {
            log.error("Failed to serialize parsed AI plan before saving", e);
            throw new AiServiceException("Failed to save your coaching plan. Please try again.", e);
        }
    }

    private String textOrDefault(JsonNode node, String field, String defaultValue) {
        JsonNode value = node.get(field);
        return (value != null && !value.isNull() && !value.asText().isBlank()) ? value.asText() : defaultValue;
    }

    private Double numberOrDefault(JsonNode node, String field, Double defaultValue) {
        JsonNode value = node.get(field);
        return (value != null && value.isNumber()) ? value.asDouble() : defaultValue;
    }
}