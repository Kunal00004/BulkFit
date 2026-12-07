package com.bulkfit.service;

import com.bulkfit.entity.AiPlan;
import com.bulkfit.entity.DietLog;
import com.bulkfit.entity.User;
import com.bulkfit.entity.WaterLog;
import com.bulkfit.entity.WorkoutLog;
import com.bulkfit.repository.AiPlanRepository;
import com.bulkfit.repository.DietLogRepository;
import com.bulkfit.repository.UserRepository;
import com.bulkfit.repository.WaterLogRepository;
import com.bulkfit.repository.WorkoutLogRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Slf4j
@Component
@RequiredArgsConstructor
public class WaterReminderScheduler {

    private static final int DEFAULT_WATER_GOAL_ML = 3000;

    private final UserRepository userRepository;
    private final WaterLogRepository waterLogRepository;
    private final WorkoutLogRepository workoutLogRepository;
    private final DietLogRepository dietLogRepository;
    private final AiPlanRepository aiPlanRepository;
    private final NutritionCalculator nutritionCalculator;
    private final PushNotificationService pushNotificationService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Scheduled(fixedRate = 900_000, initialDelay = 60_000)
    public void sendDueReminders() {
        if (!pushNotificationService.isPushConfigured()) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDate today = now.toLocalDate();
        int currentHour = now.getHour();

        List<User> users = userRepository
                .findByWaterReminderEnabledTrueOrWorkoutReminderEnabledTrueOrCalorieReminderEnabledTrue();

        for (User user : users) {
            boolean userUpdated = false;
            try {
                if (Boolean.TRUE.equals(user.getWaterReminderEnabled())) {
                    userUpdated |= processWaterReminder(user, now, today, currentHour);
                }
                if (Boolean.TRUE.equals(user.getWorkoutReminderEnabled())) {
                    userUpdated |= processWorkoutReminder(user, today, currentHour);
                }
                if (Boolean.TRUE.equals(user.getCalorieReminderEnabled())) {
                    userUpdated |= processCalorieReminder(user, today, currentHour);
                }
                if (userUpdated) {
                    userRepository.save(user);
                }
            } catch (Exception e) {
                log.error("Error processing reminders for user {}: {}", user.getId(), e.getMessage());
            }
        }
    }

    private boolean processWaterReminder(User user, LocalDateTime now, LocalDate today, int currentHour) {
        int startHour = user.getWaterReminderStartHour() != null ? user.getWaterReminderStartHour() : 9;
        int endHour = user.getWaterReminderEndHour() != null ? user.getWaterReminderEndHour() : 22;

        if (!isWithinActiveHours(currentHour, startHour, endHour)) {
            return false;
        }

        int intervalMinutes = user.getWaterReminderIntervalMinutes() != null
                ? Math.max(30, user.getWaterReminderIntervalMinutes())
                : 120;

        if (user.getLastWaterReminderSentAt() != null) {
            long minsSinceLastPush = Duration.between(user.getLastWaterReminderSentAt(), now).toMinutes();
            if (minsSinceLastPush < intervalMinutes) {
                return false;
            }
        }

        int goalMl = (user.getDailyWaterGoalMl() != null && user.getDailyWaterGoalMl() > 0)
                ? user.getDailyWaterGoalMl()
                : DEFAULT_WATER_GOAL_ML;

        List<WaterLog> todayLogs = waterLogRepository.findByUserAndLogDateOrderByIdDesc(user, today);
        int totalMl = todayLogs.stream().mapToInt(WaterLog::getAmountMl).sum();
        if (totalMl >= goalMl) {
            return false;
        }

        if (!todayLogs.isEmpty() && todayLogs.get(0).getLoggedAt() != null) {
            long minsSinceLastDrink = Duration.between(todayLogs.get(0).getLoggedAt(), now).toMinutes();
            if (minsSinceLastDrink < intervalMinutes) {
                return false;
            }
        }

        String name = firstNameOf(user);
        int remainingMl = goalMl - totalMl;
        int pct = Math.round((totalMl * 100f) / goalMl);

        String title;
        String body;
        int variant = currentHour % 3;
        if (variant == 0) {
            title = "Fuel the Pump, " + name + "! 💧";
            body = String.format("Muscles are 75%% water — you're at %d%% (%d/%d ml). Knock back a glass (%d ml left)!",
                    pct, totalMl, goalMl, remainingMl);
        } else if (variant == 1) {
            title = "Hydration Check 💧";
            body = String.format("Stay sharp, %s! Only %d ml left to crush today's %.1fL hydration target.",
                    name, remainingMl, goalMl / 1000.0);
        } else {
            title = "Quick Sip Break, " + name + " 💧";
            body = String.format("%d/%d ml logged today. Top up now for better strength & faster recovery!",
                    totalMl, goalMl);
        }

        boolean sent = pushNotificationService.sendPushToUser(user, title, body, "/diet", "bulkfit-water-reminder");
        if (sent) {
            user.setLastWaterReminderSentAt(now);
            log.info("Sent water reminder to user {} ({}/{} ml)", user.getId(), totalMl, goalMl);
            return true;
        }
        return false;
    }

    private boolean processWorkoutReminder(User user, LocalDate today, int currentHour) {
        if (today.equals(user.getLastWorkoutReminderDate())) {
            return false;
        }

        int targetHour = user.getWorkoutReminderHour() != null ? user.getWorkoutReminderHour() : 18;
        if (currentHour < targetHour || currentHour > targetHour + 1) {
            return false;
        }

        List<WorkoutLog> todayWorkouts = workoutLogRepository.findByUserAndLogDateOrderByIdDesc(user, today);
        if (!todayWorkouts.isEmpty()) {
            return false; // Aaj ka workout already log ho chuka hai
        }

        String name = firstNameOf(user);
        String title = "Time to Train, " + name + "! 💪";
        String body = "Zero sets logged today — warm up, chase progressive overload, and build lean mass!";

        // AI Coach plan se aaj ka exact focus (ya Rest Day) check karo
        Optional<AiPlan> savedPlan = aiPlanRepository.findByUser(user);
        if (savedPlan.isPresent() && savedPlan.get().getPlanJsonData() != null) {
            try {
                JsonNode root = objectMapper.readTree(savedPlan.get().getPlanJsonData());
                JsonNode days = root.path("weeklyWorkoutPlan");
                String todayPrefix = today.getDayOfWeek().name().substring(0, 3).toLowerCase();

                if (days.isArray()) {
                    for (JsonNode dayNode : days) {
                        String dayName = dayNode.path("day").asText("").toLowerCase();
                        if (dayName.startsWith(todayPrefix)) {
                            if (dayNode.path("restDay").asBoolean(false)) {
                                return false; // Rest day par workout alert skip karo
                            }
                            String focus = dayNode.path("focus").asText("").trim();
                            if (!focus.isBlank()) {
                                title = "Workout Time: " + focus + " 💪";
                                body = "Hey " + name + ", your " + focus + " split is lined up today. Tap to start tracking sets!";
                            }
                            break;
                        }
                    }
                }
            } catch (Exception e) {
                log.debug("Could not inspect AI plan for workout reminder: {}", e.getMessage());
            }
        }

        boolean sent = pushNotificationService.sendPushToUser(user, title, body, "/workout", "bulkfit-workout-reminder");
        if (sent) {
            user.setLastWorkoutReminderDate(today);
            log.info("Sent workout reminder to user {}", user.getId());
            return true;
        }
        return false;
    }

    private boolean processCalorieReminder(User user, LocalDate today, int currentHour) {
        if (today.equals(user.getLastCalorieReminderDate())) {
            return false;
        }

        int targetHour = user.getCalorieReminderHour() != null ? user.getCalorieReminderHour() : 20;
        if (currentHour < targetHour || currentHour > targetHour + 1) {
            return false;
        }

        double calorieGoal = nutritionCalculator.calculateDailyCalorieGoal(user);
        double proteinGoal = nutritionCalculator.calculateDailyProteinGoalGrams(user);

        List<DietLog> todayMeals = dietLogRepository.findByUserAndLogDateOrderByIdDesc(user, today);
        double consumedCalories = todayMeals.stream().mapToDouble(DietLog::getComputedCalories).sum();
        double consumedProtein = todayMeals.stream().mapToDouble(DietLog::getComputedProtein).sum();

        if (consumedCalories >= calorieGoal) {
            return false; // Surplus already hit!
        }

        String name = firstNameOf(user);
        long remainingCals = Math.round(calorieGoal - consumedCalories);
        long remainingProtein = Math.max(0, Math.round(proteinGoal - consumedProtein));

        String title = "Protect Your Bulk Surplus, " + name + " 🔥";
        String body = remainingProtein > 0
                ? String.format("You're still %d kcal & %dg protein short today. Grab a solid meal or shake before bed!",
                remainingCals, remainingProtein)
                : String.format("Protein is on point — just %d kcal left to lock in today's surplus!", remainingCals);

        boolean sent = pushNotificationService.sendPushToUser(user, title, body, "/diet", "bulkfit-calorie-reminder");
        if (sent) {
            user.setLastCalorieReminderDate(today);
            log.info("Sent calorie surplus reminder to user {} ({} kcal left)", user.getId(), remainingCals);
            return true;
        }
        return false;
    }

    private String firstNameOf(User user) {
        if (user.getFullName() == null || user.getFullName().isBlank()) return "Champ";
        return user.getFullName().trim().split("\\s+")[0];
    }

    private boolean isWithinActiveHours(int currentHour, int startHour, int endHour) {
        if (startHour <= endHour) {
            return currentHour >= startHour && currentHour <= endHour;
        }
        return currentHour >= startHour || currentHour <= endHour;
    }
}