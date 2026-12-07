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

        PushSubscription subscription = subscriptionRepository.findByEndpoint(request.getEndpoint())
                .orElseGet(PushSubscription::new);

        subscription.setUser(user);
        subscription.setEndpoint(request.getEndpoint().trim());
        subscription.setP256dh(request.getP256dh().trim());
        subscription.setAuth(request.getAuth().trim());

        subscriptionRepository.save(subscription);
        return buildSettingsResponse(user);
    }

    @Override
    @Transactional
    public WaterReminderSettingsResponse unsubscribe(String endpoint) {
        User user = userService.getCurrentUserEntity();
        if (endpoint != null && !endpoint.isBlank()) {
            subscriptionRepository.deleteByEndpointAndUserId(endpoint.trim(), user.getId());
        }
        return buildSettingsResponse(user);
    }

    @Override
    @Transactional(readOnly = true)
    public WaterReminderSettingsResponse getReminderSettings() {
        User user = userService.getCurrentUserEntity();
        return buildSettingsResponse(user);
    }

    @Override
    @Transactional
    public WaterReminderSettingsResponse updateReminderSettings(WaterReminderSettingsRequest request) {
        User user = userService.getCurrentUserEntity();
        user.setWaterReminderEnabled(request.getEnabled());
        user.setWaterReminderIntervalMinutes(request.getIntervalMinutes());
        user.setWaterReminderStartHour(request.getStartHour());
        user.setWaterReminderEndHour(request.getEndHour());
        userRepository.save(user);
        return buildSettingsResponse(user);
    }

    @Override
    @Transactional
    public void sendTestNotification() {
        if (!isPushConfigured()) {
            throw new BadRequestException("Push notifications are not configured on the server.");
        }

        User user = userService.getCurrentUserEntity();
        boolean sent = sendPushToUser(
                user,
                "BulkFit Hydration Check 💧",
                "Push reminders are live! Time for a quick glass of water.",
                "/diet"
        );

        if (!sent) {
            throw new BadRequestException("No active device subscription found. Turn on reminders first.");
        }
    }

    @Override
    @Transactional
    public boolean sendPushToUser(User user, String title, String body, String url) {
        if (!isPushConfigured()) return false;

        List<PushSubscription> subscriptions = subscriptionRepository.findByUserId(user.getId());
        if (subscriptions.isEmpty()) return false;

        byte[] payload;
        try {
            String json = objectMapper.writeValueAsString(Map.of(
                    "title", title,
                    "body", body,
                    "url", url != null ? url : "/diet",
                    "tag", "bulkfit-water-reminder"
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

    private WaterReminderSettingsResponse buildSettingsResponse(User user) {
        return WaterReminderSettingsResponse.builder()
                .enabled(Boolean.TRUE.equals(user.getWaterReminderEnabled()))
                .intervalMinutes(user.getWaterReminderIntervalMinutes() != null ? user.getWaterReminderIntervalMinutes() : 120)
                .startHour(user.getWaterReminderStartHour() != null ? user.getWaterReminderStartHour() : 9)
                .endHour(user.getWaterReminderEndHour() != null ? user.getWaterReminderEndHour() : 22)
                .hasSubscription(subscriptionRepository.existsByUserId(user.getId()))
                .pushConfigured(isPushConfigured())
                .build();
    }
}