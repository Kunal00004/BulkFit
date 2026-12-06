package com.bulkfit.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiCoachResponse {

    private String summary;
    private Double dailyCalorieTarget;
    private Double dailyProteinTargetGrams;

    private String goal;
    private String dietPreference;
    private String workoutStyle;

    private List<WorkoutDay> weeklyWorkoutPlan;
    private List<MealDay> weeklyMealPlan;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class WorkoutDay {
        private String day;
        private String focus;
        private List<String> exercises;
        private boolean restDay;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MealDay {
        private String day;
        private List<Meal> meals;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Meal {
        private String mealType;
        private String description;
        private Double estimatedCalories;
    }
}