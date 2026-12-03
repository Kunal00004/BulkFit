package com.bulkfit.service;

import com.bulkfit.dto.DailyWaterSummaryResponse;
import com.bulkfit.dto.WaterGoalUpdateRequest;
import com.bulkfit.dto.WaterLogRequest;

import java.time.LocalDate;

public interface WaterService {
    DailyWaterSummaryResponse getDailySummary(LocalDate date);
    DailyWaterSummaryResponse logWater(WaterLogRequest request);
    DailyWaterSummaryResponse updateWaterGoal(WaterGoalUpdateRequest request);
    DailyWaterSummaryResponse deleteWaterLog(Long id);
}