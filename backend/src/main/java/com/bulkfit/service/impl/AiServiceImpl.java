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
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiServiceImpl implements AiService {

    private static final Pattern JSON_BLOCK_PATTERN = Pattern.compile("\\{[\\s\\S]*\\}");
    private static final List<String> GEMINI_VISION_MODELS = List.of(
            "gemini-3.5-flash-lite",
            "gemini-3.1-flash-lite"
    );

    private final UserService userService;
    private final NutritionCalculator nutritionCalculator;
    private final AiPlanRepository aiPlanRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final WebClient webClient = WebClient.builder()
            .codecs(configurer -> configurer.defaultCodecs().maxInMemorySize(10 * 1024 * 1024))
            .build();

    @Value("${bulkfit.ai.groq.apiKey}")
    private String groqApiKey;

    @Value("${bulkfit.ai.openrouter.apiKey}")
    private String openRouterApiKey;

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
                You are an advanced nutrition vision assistant for a fitness app called BulkFit.
                Analyze this food photo and identify ALL distinct food items or ingredients visible.
                For each item, estimate its portion/weight in grams. Provide ACCURATE nutrition facts per 100g.
                DO NOT return 0 for macros unless it's genuinely 0 (like water).
                Respond with ONLY a raw JSON object (no markdown, no extra text) in EXACTLY this shape:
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
                        "responseMimeType", "application/json"
                )
        );

        String rawText = callGoogleGeminiWithFallback(geminiRequestBody);
        log.debug("Raw Gemini vision response: {}", rawText);
        JsonNode json = extractJson(rawText);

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
    public AiCoachResponse generateCoachingPlan(AiCoachRequest request) {
        User user = userService.getCurrentUserEntity();
        double calorieGoal = nutritionCalculator.calculateDailyCalorieGoal(user);
        double proteinGoal = nutritionCalculator.calculateDailyProteinGoalGrams(user);

        String styleLower = request.getWorkoutStyle() != null ? request.getWorkoutStyle().toLowerCase() : "";
        String equipmentRule;
        if (styleLower.contains("resistance") && styleLower.contains("dumbbell")) {
            equipmentRule = "- STRICT EQUIPMENT RULE: Use ONLY resistance tubes/bands (with handles, door anchor, ankle straps), dumbbells, and bodyweight exercises (e.g., Resistance Band Lat Pulldown, Resistance Band Seated Row, Resistance Band Chest Fly, Push-Ups, Dumbbell Shoulder Press). NEVER suggest barbells or gym machines.";
        } else if (styleLower.contains("resistance")) {
            equipmentRule = "- STRICT EQUIPMENT RULE: Use ONLY resistance tube/band exercises (using handles, door anchor, and ankle straps—e.g., Resistance Band Chest Press, Resistance Band Lat Pulldown, Resistance Band Seated Row, Resistance Band Face Pulls, Resistance Band Bicep Curls, Resistance Band Tricep Pushdown, Resistance Band Lateral Raises, Resistance Band Squats) combined with bodyweight compounds (Normal/Incline/Decline Push-Ups, Lunges, Plank). NEVER suggest dumbbells, barbells, or gym machines.";
        } else if (styleLower.contains("bodyweight")) {
            equipmentRule = "- STRICT EQUIPMENT RULE: Use ONLY zero-equipment bodyweight exercises. NEVER suggest dumbbells, bands, barbells, or machines.";
        } else if (styleLower.contains("dumbbell")) {
            equipmentRule = "- STRICT EQUIPMENT RULE: Use ONLY dumbbell and bodyweight exercises. NEVER suggest barbells or gym machines.";
        } else {
            equipmentRule = "- Use standard gym equipment (barbells, dumbbells, cables, machines) appropriate for hypertrophy.";
        }

        String prompt = String.format("""
                CRITICAL INSTRUCTION: Return ONLY a valid JSON object. No markdown, no extra text.
                
                Act as an expert fitness coach for BulkFit, helping underweight users gain muscle mass.

                Client profile:
                - Weight: %.1f kg | Height: %.1f cm | Age: %d
                - Goal: %s | Diet: %s | Workout Style: %s
                - Daily Target: %.0f kcal | %.0f g protein

                Create a 7-day workout routine and meal plan in EXACTLY this JSON shape:
                {
                  "summary": "2 sentence coach intro",
                  "dailyCalorieTarget": number,
                  "dailyProteinTargetGrams": number,
                  "weeklyWorkoutPlan": [
                    { "day": "Monday", "focus": "string", "exercises": ["Push-Ups - 4x12", "Pike Push-Ups - 3x10"], "restDay": boolean }
                  ],
                  "weeklyMealPlan": [
                    { "day": "Monday", "meals": [ { "mealType": "Breakfast", "description": "string", "estimatedCalories": number } ] }
                  ]
                }
                Rules:
                - Must contain exactly 7 entries per array (Monday to Sunday).
                %s
                - Format EVERY exercise string strictly as "Exercise Name - SETSxREPS" (e.g. "Resistance Band Lat Pulldown - 4x12", "Push-Ups - 3x15").
                - For rest days, set restDay to true and exercises to an empty array [].
                - Keep meal descriptions short (max 8 words).
                """,
                user.getCurrentWeightKg(), user.getHeightCm(), user.getAge(),
                request.getGoal(), request.getDietPreference(), request.getWorkoutStyle(),
                calorieGoal, proteinGoal,
                equipmentRule
        );

        Map<String, Object> requestBody = Map.of(
                "model", "openai/gpt-oss-20b",
                "max_tokens", 6000,
                "reasoning_effort", "low",
                "response_format", Map.of("type", "json_object"),
                "messages", List.of(
                        Map.of("role", "system", "content", "You are a helpful AI fitness coach. Output ONLY valid JSON."),
                        Map.of("role", "user", "content", prompt)
                ),
                "temperature", 0.7
        );

        String rawText = callGroqApi(requestBody);
        AiCoachResponse parsed = parseCoachResponse(rawText, calorieGoal, proteinGoal);

        try {
            String cleanJson = objectMapper.writeValueAsString(parsed);
            AiPlan existingPlan = aiPlanRepository.findByUser(user).orElse(new AiPlan());
            existingPlan.setUser(user);
            existingPlan.setPlanJsonData(cleanJson);
            aiPlanRepository.save(existingPlan);
        } catch (Exception e) {
            log.error("Failed to serialize parsed AI plan before saving", e);
            throw new AiServiceException("Failed to save your coaching plan. Please try again.", e);
        }

        return parsed;
    }

    private String callGoogleGeminiWithFallback(Map<String, Object> requestBody) {
        AiServiceException lastException = null;
        for (String model : GEMINI_VISION_MODELS) {
            try {
                return callGoogleGeminiForVision(model, requestBody);
            } catch (AiServiceException e) {
                log.warn("Gemini model '{}' failed ({}). Trying next fallback model...", model, e.getMessage());
                lastException = e;
            }
        }
        throw lastException != null
                ? lastException
                : new AiServiceException("All Vision AI models are currently busy. Please try again in a moment.");
    }

    private String callGroqApi(Map<String, Object> requestBody) {
        if (groqApiKey == null || groqApiKey.isBlank()) {
            throw new AiServiceException("AI coaching service is not configured.");
        }

        try {
            JsonNode response = webClient.post()
                    .uri("https://api.groq.com/openai/v1/chat/completions")
                    .header("Authorization", "Bearer " + groqApiKey.trim())
                    .header("Content-Type", "application/json")
                    .bodyValue(requestBody)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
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
            log.error("Groq API rejected request (status {}): {}", e.getStatusCode(), e.getResponseBodyAsString());
            throw new AiServiceException("AI coach is temporarily unavailable. Please try again in a moment.", e);
        } catch (AiServiceException e) {
            throw e;
        } catch (Exception e) {
            log.error("Groq API call failed", e);
            throw new AiServiceException("Failed to reach the AI coaching service. Please try again.", e);
        }
    }

    private String callGoogleGeminiForVision(String model, Map<String, Object> requestBody) {
        if (openRouterApiKey == null || openRouterApiKey.isBlank()) {
            throw new AiServiceException("Vision AI service is not configured.");
        }

        try {
            JsonNode response = webClient.post()
                    .uri("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + openRouterApiKey.trim())
                    .header("Content-Type", "application/json")
                    .bodyValue(requestBody)
                    .retrieve()
                    .bodyToMono(JsonNode.class)
                    .block();

            if (response == null) {
                throw new AiServiceException("Vision AI returned an empty response.");
            }

            JsonNode textNode = response.path("candidates").path(0).path("content").path("parts").path(0).path("text");
            if (textNode.isMissingNode() || textNode.asText().isBlank()) {
                throw new AiServiceException("Vision AI did not return a usable result.");
            }
            return textNode.asText();

        } catch (WebClientResponseException e) {
            log.error("Gemini Vision ({}) rejected request (status {}): {}", model, e.getStatusCode(), e.getResponseBodyAsString());
            throw new AiServiceException("Food scanner is temporarily busy. Please try again in a moment.", e);
        } catch (AiServiceException e) {
            throw e;
        } catch (Exception e) {
            log.error("Gemini Vision API call failed for model {}", model, e);
            throw new AiServiceException("Failed to reach the Vision AI service. Please try again.", e);
        }
    }

    private JsonNode extractJson(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            throw new AiServiceException("AI returned empty text.");
        }

        String cleanedText = rawText
                .replaceAll("(?s)<think>.*?</think>", "")
                .replaceAll("```json", "")
                .replaceAll("```", "")
                .trim();

        try {
            return objectMapper.readTree(cleanedText);
        } catch (Exception firstAttemptFailed) {
            Matcher matcher = JSON_BLOCK_PATTERN.matcher(cleanedText);
            if (matcher.find()) {
                try {
                    return objectMapper.readTree(matcher.group());
                } catch (Exception e) {
                    log.error("Failed to parse extracted JSON block from rawText: {}", rawText);
                    throw new AiServiceException("AI response could not be parsed.", e);
                }
            }
            log.error("Failed to parse JSON from rawText: {}", rawText);
            throw new AiServiceException("AI response could not be parsed.", firstAttemptFailed);
        }
    }

    private AiCoachResponse parseCoachResponse(String rawText, double fallbackCalories, double fallbackProtein) {
        JsonNode json = extractJson(rawText);
        try {
            AiCoachResponse.AiCoachResponseBuilder builder = AiCoachResponse.builder()
                    .summary(textOrDefault(json, "summary", "Here is your personalized plan."))
                    .dailyCalorieTarget(numberOrDefault(json, "dailyCalorieTarget", fallbackCalories))
                    .dailyProteinTargetGrams(numberOrDefault(json, "dailyProteinTargetGrams", fallbackProtein));

            List<AiCoachResponse.WorkoutDay> workoutDays = objectMapper.convertValue(
                    json.path("weeklyWorkoutPlan"),
                    objectMapper.getTypeFactory().constructCollectionType(List.class, AiCoachResponse.WorkoutDay.class)
            );
            List<AiCoachResponse.MealDay> mealDays = objectMapper.convertValue(
                    json.path("weeklyMealPlan"),
                    objectMapper.getTypeFactory().constructCollectionType(List.class, AiCoachResponse.MealDay.class)
            );

            builder.weeklyWorkoutPlan(workoutDays != null ? workoutDays : List.of());
            builder.weeklyMealPlan(mealDays != null ? mealDays : List.of());

            return builder.build();
        } catch (Exception e) {
            log.error("Failed to map AI coach response: {}", rawText, e);
            throw new AiServiceException("AI returned an unexpected plan format. Please try generating again.", e);
        }
    }

    private String textOrDefault(JsonNode node, String field, String defaultValue) {
        JsonNode value = node.get(field);
        return (value != null && !value.isNull()) ? value.asText() : defaultValue;
    }

    private Double numberOrDefault(JsonNode node, String field, Double defaultValue) {
        JsonNode value = node.get(field);
        return (value != null && value.isNumber()) ? value.asDouble() : defaultValue;
    }
}