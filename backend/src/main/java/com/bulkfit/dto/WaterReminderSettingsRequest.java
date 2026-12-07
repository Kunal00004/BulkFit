package com.bulkfit.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class WaterReminderSettingsRequest {

    @NotNull(message = "Enabled flag is required")
    private Boolean enabled;

    @NotNull(message = "Interval is required")
    @Min(value = 30, message = "Minimum interval is 30 minutes")
    @Max(value = 360, message = "Maximum interval is 360 minutes")
    private Integer intervalMinutes;

    @NotNull(message = "Start hour is required")
    @Min(value = 0, message = "Start hour must be 0-23")
    @Max(value = 23, message = "Start hour must be 0-23")
    private Integer startHour;

    @NotNull(message = "End hour is required")
    @Min(value = 0, message = "End hour must be 0-23")
    @Max(value = 23, message = "End hour must be 0-23")
    private Integer endHour;

    private Boolean workoutReminderEnabled;

    @Min(value = 0, message = "Workout hour must be 0-23")
    @Max(value = 23, message = "Workout hour must be 0-23")
    private Integer workoutReminderHour;

    private Boolean calorieReminderEnabled;

    @Min(value = 0, message = "Calorie reminder hour must be 0-23")
    @Max(value = 23, message = "Calorie reminder hour must be 0-23")
    private Integer calorieReminderHour;
}