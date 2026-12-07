package com.bulkfit.controller;

import com.bulkfit.dto.PushSubscriptionRequest;
import com.bulkfit.dto.WaterReminderSettingsRequest;
import com.bulkfit.dto.WaterReminderSettingsResponse;
import com.bulkfit.service.PushNotificationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final PushNotificationService pushNotificationService;

    @GetMapping("/vapid-public-key")
    public ResponseEntity<?> getVapidPublicKey() {
        return ResponseEntity.ok(Map.of("publicKey", pushNotificationService.getVapidPublicKey()));
    }

    @PostMapping("/subscribe")
    public ResponseEntity<WaterReminderSettingsResponse> subscribe(
            @Valid @RequestBody PushSubscriptionRequest request) {
        return ResponseEntity.ok(pushNotificationService.subscribe(request));
    }

    @PostMapping("/unsubscribe")
    public ResponseEntity<WaterReminderSettingsResponse> unsubscribe(
            @RequestBody(required = false) Map<String, String> body) {
        String endpoint = body != null ? body.get("endpoint") : null;
        return ResponseEntity.ok(pushNotificationService.unsubscribe(endpoint));
    }

    @GetMapping("/water-reminder")
    public ResponseEntity<WaterReminderSettingsResponse> getReminderSettings() {
        return ResponseEntity.ok(pushNotificationService.getReminderSettings());
    }

    @PatchMapping("/water-reminder")
    public ResponseEntity<WaterReminderSettingsResponse> updateReminderSettings(
            @Valid @RequestBody WaterReminderSettingsRequest request) {
        return ResponseEntity.ok(pushNotificationService.updateReminderSettings(request));
    }

    @PostMapping("/test")
    public ResponseEntity<?> sendTestNotification(
            @RequestParam(defaultValue = "water") String type) {
        pushNotificationService.sendTestNotification(type);
        return ResponseEntity.ok(Map.of("message", "Test notification sent! Check your device."));
    }
}