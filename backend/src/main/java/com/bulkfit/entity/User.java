package com.bulkfit.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String email;

    @JsonIgnore
    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private int age;

    @Column(nullable = false, length = 10)
    private String gender;

    @Column(name = "activity_level", nullable = false)
    private String activityLevel;

    @Column(name = "height_cm", nullable = false)
    private Double heightCm;

    @Column(name = "current_weight_kg", nullable = false)
    private Double currentWeightKg;

    @Column(name = "target_weight_kg", nullable = false)
    private Double targetWeightKg;

    @Column(name = "daily_water_goal_ml")
    private Integer dailyWaterGoalMl;

    @Column(name = "water_reminder_enabled")
    private Boolean waterReminderEnabled;

    @Column(name = "water_reminder_interval_min")
    private Integer waterReminderIntervalMinutes;

    @Column(name = "water_reminder_start_hour")
    private Integer waterReminderStartHour;

    @Column(name = "water_reminder_end_hour")
    private Integer waterReminderEndHour;

    @Column(name = "last_water_reminder_sent_at")
    private LocalDateTime lastWaterReminderSentAt;

    @Column(nullable = false, length = 20)
    private String role;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.role == null) {
            this.role = "ROLE_USER";
        }
        if (this.dailyWaterGoalMl == null) {
            this.dailyWaterGoalMl = 3000;
        }
        if (this.waterReminderEnabled == null) {
            this.waterReminderEnabled = false;
        }
        if (this.waterReminderIntervalMinutes == null) {
            this.waterReminderIntervalMinutes = 120;
        }
        if (this.waterReminderStartHour == null) {
            this.waterReminderStartHour = 9;
        }
        if (this.waterReminderEndHour == null) {
            this.waterReminderEndHour = 22;
        }
    }
}