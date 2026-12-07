package com.bulkfit.service;

import com.bulkfit.entity.User;
import com.bulkfit.entity.WaterLog;
import com.bulkfit.repository.UserRepository;
import com.bulkfit.repository.WaterLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class WaterReminderScheduler {

    private static final int DEFAULT_WATER_GOAL_ML = 3000;

    private final UserRepository userRepository;
    private final WaterLogRepository waterLogRepository;
    private final PushNotificationService pushNotificationService;

    // Har 15 minute me background check (startup ke 1 min baad se)
    @Scheduled(fixedRate = 900_000, initialDelay = 60_000)
    public void sendDueWaterReminders() {
        if (!pushNotificationService.isPushConfigured()) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDate today = now.toLocalDate();
        int currentHour = now.getHour();

        List<User> users = userRepository.findByWaterReminderEnabledTrue();
        for (User user : users) {
            try {
                processUserReminder(user, now, today, currentHour);
            } catch (Exception e) {
                log.error("Error processing water reminder for user {}: {}", user.getId(), e.getMessage());
            }
        }
    }

    private void processUserReminder(User user, LocalDateTime now, LocalDate today, int currentHour) {
        int startHour = user.getWaterReminderStartHour() != null ? user.getWaterReminderStartHour() : 9;
        int endHour = user.getWaterReminderEndHour() != null ? user.getWaterReminderEndHour() : 22;

        if (!isWithinActiveHours(currentHour, startHour, endHour)) {
            return;
        }

        int intervalMinutes = user.getWaterReminderIntervalMinutes() != null
                ? Math.max(30, user.getWaterReminderIntervalMinutes())
                : 120;

        if (user.getLastWaterReminderSentAt() != null) {
            long minutesSinceLastPush = Duration.between(user.getLastWaterReminderSentAt(), now).toMinutes();
            if (minutesSinceLastPush < intervalMinutes) {
                return;
            }
        }

        int goalMl = (user.getDailyWaterGoalMl() != null && user.getDailyWaterGoalMl() > 0)
                ? user.getDailyWaterGoalMl()
                : DEFAULT_WATER_GOAL_ML;

        List<WaterLog> todayLogs = waterLogRepository.findByUserAndLogDateOrderByIdDesc(user, today);
        int totalMl = todayLogs.stream().mapToInt(WaterLog::getAmountMl).sum();

        // Aaj ka water goal poora ho chuka hai
        if (totalMl >= goalMl) {
            return;
        }

        // Agar user ne pichle interval ke andar paani log kar liya hai toh nag mat karo
        if (!todayLogs.isEmpty() && todayLogs.get(0).getLoggedAt() != null) {
            long minutesSinceLastDrink = Duration.between(todayLogs.get(0).getLoggedAt(), now).toMinutes();
            if (minutesSinceLastDrink < intervalMinutes) {
                return;
            }
        }

        int remainingMl = goalMl - totalMl;
        String title = "Time to hydrate! 💧";
        String body = String.format(
                "You're at %d/%d ml today — grab a glass (%d ml left to hit your target).",
                totalMl, goalMl, remainingMl
        );

        boolean sent = pushNotificationService.sendPushToUser(user, title, body, "/diet");
        if (sent) {
            user.setLastWaterReminderSentAt(now);
            userRepository.save(user);
            log.info("Sent hydration reminder to user {} ({}/{} ml)", user.getId(), totalMl, goalMl);
        }
    }

    private boolean isWithinActiveHours(int currentHour, int startHour, int endHour) {
        if (startHour <= endHour) {
            return currentHour >= startHour && currentHour <= endHour;
        }
        // Overnight schedule support (e.g. 10 AM to 1 AM)
        return currentHour >= startHour || currentHour <= endHour;
    }
}