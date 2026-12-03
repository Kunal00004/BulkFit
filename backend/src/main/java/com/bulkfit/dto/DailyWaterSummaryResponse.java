package com.bulkfit.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DailyWaterSummaryResponse {
    private Integer totalMl;
    private Integer goalMl;
    private Integer remainingMl;
    private Integer percentage;
    private boolean goalMet;
    private List<WaterLogResponse> logs;
}