package com.bulkfit.service;

import com.bulkfit.entity.User;
import org.springframework.stereotype.Component;

/**
 * BulkFit's core math engine.
 * Uses dynamic Mifflin-St Jeor BMR equation and activity multipliers.
 * Calculates caloric targets tuned to the user's selected fitness goal.
 */
@Component
public class NutritionCalculator {

    private static final double SURPLUS_CALORIES = 400.0;
    private static final double PROTEIN_PER_KG_BODYWEIGHT = 2.0;

    public double calculateBmr(User user) {
        double baseBmr = (10 * user.getCurrentWeightKg())
                + (6.25 * user.getHeightCm())
                - (5 * user.getAge());

        if (user.getGender() != null && user.getGender().equalsIgnoreCase("FEMALE")) {
            return baseBmr - 161;
        } else {
            return baseBmr + 5;
        }
    }

    public double calculateMaintenanceCalories(User user) {
        double activityMultiplier = 1.2;

        if (user.getActivityLevel() != null) {
            switch (user.getActivityLevel().toUpperCase()) {
                case "LIGHT":
                    activityMultiplier = 1.375;
                    break;
                case "MODERATE":
                    activityMultiplier = 1.55;
                    break;
                case "ACTIVE":
                    activityMultiplier = 1.725;
                    break;
                case "EXTRA_ACTIVE":
                    activityMultiplier = 1.9;
                    break;
                default:
                    activityMultiplier = 1.2;
            }
        }
        return calculateBmr(user) * activityMultiplier;
    }

    public double calculateDailyCalorieGoal(User user) {
        return Math.round(calculateMaintenanceCalories(user) + SURPLUS_CALORIES);
    }

    public double calculateDailyProteinGoalGrams(User user) {
        return Math.round(user.getCurrentWeightKg() * PROTEIN_PER_KG_BODYWEIGHT);
    }

    public double calculateGoalCalorieTarget(User user, String goal) {
        double maintenance = calculateMaintenanceCalories(user);
        String normalized = goal != null ? goal.trim().toLowerCase() : "lean bulk";

        double adjusted;
        if (normalized.contains("fat loss") || normalized.contains("cut")) {
            adjusted = Math.max(1300.0, maintenance - 400.0);
        } else if (normalized.contains("recomp")) {
            adjusted = Math.max(1400.0, maintenance - 150.0);
        } else if (normalized.contains("maintenance") || normalized.contains("maintain")) {
            adjusted = maintenance;
        } else {
            adjusted = maintenance + SURPLUS_CALORIES;
        }
        return Math.round(adjusted);
    }

    public double calculateGoalProteinTargetGrams(User user, String goal) {
        String normalized = goal != null ? goal.trim().toLowerCase() : "lean bulk";
        double multiplier = (normalized.contains("fat loss") || normalized.contains("recomp")) ? 2.2 : 2.0;
        return Math.round(user.getCurrentWeightKg() * multiplier);
    }
}