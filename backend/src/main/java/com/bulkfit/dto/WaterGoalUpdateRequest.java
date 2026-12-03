package com.bulkfit.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class WaterGoalUpdateRequest {

    @NotNull(message = "Daily water goal is required")
    @Min(value = 500, message = "Daily water goal must be at least 500 ml")
    @Max(value = 10000, message = "Daily water goal cannot exceed 10000 ml")
    private Integer dailyWaterGoalMl;
}