package com.bulkfit.controller;

import com.bulkfit.dto.DailyWaterSummaryResponse;
import com.bulkfit.dto.WaterGoalUpdateRequest;
import com.bulkfit.dto.WaterLogRequest;
import com.bulkfit.service.WaterService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/water")
@RequiredArgsConstructor
public class WaterController {

    private final WaterService waterService;

    @GetMapping("/summary")
    public ResponseEntity<DailyWaterSummaryResponse> getDailySummary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(waterService.getDailySummary(date));
    }

    @PostMapping("/logs")
    public ResponseEntity<DailyWaterSummaryResponse> logWater(@Valid @RequestBody WaterLogRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(waterService.logWater(request));
    }

    @PatchMapping("/goal")
    public ResponseEntity<DailyWaterSummaryResponse> updateGoal(@Valid @RequestBody WaterGoalUpdateRequest request) {
        return ResponseEntity.ok(waterService.updateWaterGoal(request));
    }

    @DeleteMapping("/logs/{id}")
    public ResponseEntity<DailyWaterSummaryResponse> deleteLog(@PathVariable Long id) {
        return ResponseEntity.ok(waterService.deleteWaterLog(id));
    }
}