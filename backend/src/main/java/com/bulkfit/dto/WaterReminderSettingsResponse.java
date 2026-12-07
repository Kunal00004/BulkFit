package com.bulkfit.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WaterReminderSettingsResponse {
    private boolean enabled;
    private Integer intervalMinutes;
    private Integer startHour;
    private Integer endHour;

    private boolean workoutReminderEnabled;
    private Integer workoutReminderHour;

    private boolean calorieReminderEnabled;
    private Integer calorieReminderHour;

    private boolean hasSubscription;
    private boolean pushConfigured;
    private String vapidPublicKey;
}