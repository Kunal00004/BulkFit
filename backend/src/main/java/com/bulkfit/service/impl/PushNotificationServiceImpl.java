package com.bulkfit.service.impl;

import com.bulkfit.dto.PushSubscriptionRequest;
import com.bulkfit.dto.WaterReminderSettingsRequest;
import com.bulkfit.dto.WaterReminderSettingsResponse;
import com.bulkfit.entity.PushSubscription;
import com.bulkfit.entity.User;
import com.bulkfit.exception.BadRequestException;
import com.bulkfit.repository.PushSubscriptionRepository;
import com.bulkfit.repository.UserRepository;
import com.bulkfit.service.PushNotificationService;
import com.bulkfit.service.UserService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.Security;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class PushNotificationServiceImpl implements PushNotificationService {

    private final PushSubscriptionRepository subscriptionRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${bulkfit.push.vapid.publicKey:}")
    private String vapidPublicKey;

    @Value("${bulkfit.push.vapid.privateKey:}")
    private String vapidPrivateKey;

    @Value("${bulkfit.push.vapid.subject:mailto:support@bulkfit.app}")
    private String vapidSubject;

    private PushService pushService;

    @PostConstruct
    public void init() {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }

        if (vapidPublicKey == null || vapidPublicKey.isBlank()
                || vapidPrivateKey == null || vapidPrivateKey.isBlank()) {
            log.warn("VAPID keys are not configured. Background web push notifications are disabled.");
            return;
        }

        try {
            this.pushService = new PushService(
                    vapidPublicKey.trim(),
                    vapidPrivateKey.trim(),
                    vapidSubject.trim()
            );
            log.info("Web Push service initialized successfully.");
        } catch (Exception e) {
            log.error("Failed to initialize Web Push service: {}", e.getMessage());
        }
    }

    @Override
    public String getVapidPublicKey() {
        if (!isPushConfigured()) {
            throw new BadRequestException("Push notifications are not configured on the server yet.");
        }
        return vapidPublicKey.trim();
    }

    @Override
    public boolean isPushConfigured() {
        return pushService != null && vapidPublicKey != null && !vapidPublicKey.isBlank();
    }

    @Override
    @Transactional
    public WaterReminderSettingsResponse subscribe(PushSubscriptionRequest request) {
        User user = userService.getCurrentUserEntity();
        String endpoint = request.getEndpoint().trim();
        String p256dh = request.getP256dh().trim();
        String auth = request.getAuth().trim();

        PushSubscription subscription = subscriptionRepository.findByEndpoint(endpoint)
                .orElseGet(PushSubscription::new);

        boolean unchanged = subscription.getId() != null
                && subscription.getUser() != null
                && subscription.getUser().getId().equals(user.getId())
                && p256dh.equals(subscription.getP256dh())
                && auth.equals(subscription.getAuth());

        if (!unchanged) {
            subscription.setUser(user);
            subscription.setEndpoint(endpoint);
            subscription.setP256dh(p256dh);
            subscription.setAuth(auth);
            subscriptionRepository.save(subscription);
        }

        return buildSettingsResponse(user, true);
    }

    @Override
    @Transactional
    public WaterReminderSettingsResponse unsubscribe(String endpoint) {
        User user = userService.getCurrentUserEntity();
        if (endpoint != null && !endpoint.isBlank()) {
            subscriptionRepository.deleteByEndpointAndUserId(endpoint.trim(), user.getId());
        }
        return buildSettingsResponse(user, subscriptionRepository.existsByUserId(user.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public WaterReminderSettingsResponse getReminderSettings() {
        User user = userService.getCurrentUserEntity();
        return buildSettingsResponse(user, subscriptionRepository.existsByUserId(user.getId()));
    }

    @Override
    @Transactional
    public WaterReminderSettingsResponse updateReminderSettings(WaterReminderSettingsRequest request) {
        User user = userService.getCurrentUserEntity();
        user.setWaterReminderEnabled(request.getEnabled());
        user.setWaterReminderIntervalMinutes(request.getIntervalMinutes());
        user.setWaterReminderStartHour(request.getStartHour());
        user.setWaterReminderEndHour(request.getEndHour());

        if (request.getWorkoutReminderEnabled() != null) {
            user.setWorkoutReminderEnabled(request.getWorkoutReminderEnabled());
        }
        if (request.getWorkoutReminderHour() != null) {
            user.setWorkoutReminderHour(request.getWorkoutReminderHour());
        }
        if (request.getCalorieReminderEnabled() != null) {
            user.setCalorieReminderEnabled(request.getCalorieReminderEnabled());
        }
        if (request.getCalorieReminderHour() != null) {
            user.setCalorieReminderHour(request.getCalorieReminderHour());
        }

        userRepository.save(user);
        return buildSettingsResponse(user, subscriptionRepository.existsByUserId(user.getId()));
    }

    @Override
    @Transactional
    public void sendTestNotification(String type) {
        if (!isPushConfigured()) {
            throw new BadRequestException("Push notifications are not configured on the server.");
        }

        User user = userService.getCurrentUserEntity();
        String firstName = user.getFullName() != null && !user.getFullName().isBlank()
                ? user.getFullName().trim().split("\\s+")[0]
                : "Champ";

        String normalized = type != null ? type.trim().toLowerCase() : "water";
        String title;
        String body;
        String url;
        String tag;

        switch (normalized) {
            case "workout" -> {
                title = "Time to Lift, " + firstName + "! 💪";
                body = "Your session is waiting — log your sets, push progressive overload, and build lean mass.";
                url = "/workout";
                tag = "bulkfit-workout-reminder";
            }
            case "calorie", "meal" -> {
                title = "Protect Your Bulk Surplus 🔥";
                body = "Don't sleep in a deficit, " + firstName + "! Log your meals & top up your daily calories and protein.";
                url = "/diet";
                tag = "bulkfit-calorie-reminder";
            }
            default -> {
                title = "Fuel the Pump, " + firstName + "! 💧";
                body = "Muscles are 75% water — grab a chilled glass now and keep your recovery & strength peaked.";
                url = "/diet";
                tag = "bulkfit-water-reminder";
            }
        }

        boolean sent = sendPushToUser(user, title, body, url, tag);
        if (!sent) {
            throw new BadRequestException("No active device subscription found. Turn on reminders first.");
        }
    }

    @Override
    @Transactional
    public boolean sendPushToUser(User user, String title, String body, String url, String tag) {
        if (!isPushConfigured()) return false;

        List<PushSubscription> subscriptions = subscriptionRepository.findByUserId(user.getId());
        if (subscriptions.isEmpty()) return false;

        byte[] payload;
        try {
            String json = objectMapper.writeValueAsString(Map.of(
                    "title", title,
                    "body", body,
                    "url", url != null ? url : "/diet",
                    "tag", tag != null ? tag : "bulkfit-reminder"
            ));
            payload = json.getBytes(StandardCharsets.UTF_8);
        } catch (Exception e) {
            log.error("Failed to serialize push payload", e);
            return false;
        }

        boolean anySent = false;
        for (PushSubscription sub : subscriptions) {
            try {
                Notification notification = new Notification(
                        sub.getEndpoint(),
                        sub.getP256dh(),
                        sub.getAuth(),
                        payload
                );
                HttpResponse response = pushService.send(notification);
                int status = response.getStatusLine().getStatusCode();

                if (status >= 200 && status < 300) {
                    anySent = true;
                } else if (status == 404 || status == 410) {
                    log.info("Removing expired push subscription {} for user {}", sub.getId(), user.getId());
                    subscriptionRepository.delete(sub);
                } else {
                    log.warn("Push service returned status {} for user {}", status, user.getId());
                }
            } catch (Exception e) {
                log.error("Failed to send push notification to subscription {}: {}", sub.getId(), e.getMessage());
            }
        }
        return anySent;
    }

    private WaterReminderSettingsResponse buildSettingsResponse(User user, boolean hasSubscription) {
        return WaterReminderSettingsResponse.builder()
                .enabled(Boolean.TRUE.equals(user.getWaterReminderEnabled()))
                .intervalMinutes(user.getWaterReminderIntervalMinutes() != null ? user.getWaterReminderIntervalMinutes() : 120)
                .startHour(user.getWaterReminderStartHour() != null ? user.getWaterReminderStartHour() : 9)
                .endHour(user.getWaterReminderEndHour() != null ? user.getWaterReminderEndHour() : 22)
                .workoutReminderEnabled(Boolean.TRUE.equals(user.getWorkoutReminderEnabled()))
                .workoutReminderHour(user.getWorkoutReminderHour() != null ? user.getWorkoutReminderHour() : 18)
                .calorieReminderEnabled(Boolean.TRUE.equals(user.getCalorieReminderEnabled()))
                .calorieReminderHour(user.getCalorieReminderHour() != null ? user.getCalorieReminderHour() : 20)
                .hasSubscription(hasSubscription)
                .pushConfigured(isPushConfigured())
                .vapidPublicKey(isPushConfigured() ? vapidPublicKey.trim() : "")
                .build();
    }
}