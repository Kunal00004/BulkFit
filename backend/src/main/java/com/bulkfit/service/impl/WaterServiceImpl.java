package com.bulkfit.service.impl;

import com.bulkfit.dto.DailyWaterSummaryResponse;
import com.bulkfit.dto.WaterGoalUpdateRequest;
import com.bulkfit.dto.WaterLogRequest;
import com.bulkfit.dto.WaterLogResponse;
import com.bulkfit.entity.User;
import com.bulkfit.entity.WaterLog;
import com.bulkfit.exception.BadRequestException;
import com.bulkfit.exception.ResourceNotFoundException;
import com.bulkfit.repository.UserRepository;
import com.bulkfit.repository.WaterLogRepository;
import com.bulkfit.service.UserService;
import com.bulkfit.service.WaterService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WaterServiceImpl implements WaterService {

    private static final int DEFAULT_WATER_GOAL_ML = 3000;

    private final WaterLogRepository waterLogRepository;
    private final UserRepository userRepository;
    private final UserService userService;

    @Override
    @Transactional(readOnly = true)
    public DailyWaterSummaryResponse getDailySummary(LocalDate date) {
        User user = userService.getCurrentUserEntity();
        LocalDate targetDate = date != null ? date : LocalDate.now();
        return buildSummary(user, targetDate);
    }

    @Override
    @Transactional
    public DailyWaterSummaryResponse logWater(WaterLogRequest request) {
        User user = userService.getCurrentUserEntity();
        LocalDate targetDate = request.getLogDate() != null ? request.getLogDate() : LocalDate.now();

        WaterLog log = WaterLog.builder()
                .user(user)
                .amountMl(request.getAmountMl())
                .logDate(targetDate)
                .build();

        waterLogRepository.save(log);
        return buildSummary(user, targetDate);
    }

    @Override
    @Transactional
    public DailyWaterSummaryResponse updateWaterGoal(WaterGoalUpdateRequest request) {
        User user = userService.getCurrentUserEntity();
        user.setDailyWaterGoalMl(request.getDailyWaterGoalMl());
        userRepository.save(user);
        return buildSummary(user, LocalDate.now());
    }

    @Override
    @Transactional
    public DailyWaterSummaryResponse deleteWaterLog(Long id) {
        User user = userService.getCurrentUserEntity();
        WaterLog log = waterLogRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Water log not found"));

        if (!log.getUser().getId().equals(user.getId())) {
            throw new BadRequestException("You do not have permission to delete this water log");
        }

        LocalDate logDate = log.getLogDate();
        waterLogRepository.delete(log);
        return buildSummary(user, logDate);
    }

    private DailyWaterSummaryResponse buildSummary(User user, LocalDate targetDate) {
        int goalMl = (user.getDailyWaterGoalMl() != null && user.getDailyWaterGoalMl() > 0)
                ? user.getDailyWaterGoalMl()
                : DEFAULT_WATER_GOAL_ML;

        List<WaterLog> logs = waterLogRepository.findByUserAndLogDateOrderByIdDesc(user, targetDate);
        int totalMl = logs.stream().mapToInt(WaterLog::getAmountMl).sum();
        int remainingMl = Math.max(0, goalMl - totalMl);
        int percentage = (int) Math.min(100, Math.round((totalMl * 100.0) / goalMl));

        List<WaterLogResponse> logResponses = logs.stream()
                .map(l -> WaterLogResponse.builder()
                        .id(l.getId())
                        .amountMl(l.getAmountMl())
                        .logDate(l.getLogDate())
                        .loggedAt(l.getLoggedAt())
                        .build())
                .collect(Collectors.toList());

        return DailyWaterSummaryResponse.builder()
                .totalMl(totalMl)
                .goalMl(goalMl)
                .remainingMl(remainingMl)
                .percentage(percentage)
                .goalMet(totalMl >= goalMl)
                .logs(logResponses)
                .build();
    }
}