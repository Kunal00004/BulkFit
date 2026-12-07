package com.bulkfit.service;

import com.bulkfit.dto.PushSubscriptionRequest;
import com.bulkfit.dto.WaterReminderSettingsRequest;
import com.bulkfit.dto.WaterReminderSettingsResponse;
import com.bulkfit.entity.User;

public interface PushNotificationService {
    String getVapidPublicKey();
    boolean isPushConfigured();
    WaterReminderSettingsResponse subscribe(PushSubscriptionRequest request);
    WaterReminderSettingsResponse unsubscribe(String endpoint);
    WaterReminderSettingsResponse getReminderSettings();
    WaterReminderSettingsResponse updateReminderSettings(WaterReminderSettingsRequest request);
    void sendTestNotification(String type);
    boolean sendPushToUser(User user, String title, String body, String url, String tag);
}