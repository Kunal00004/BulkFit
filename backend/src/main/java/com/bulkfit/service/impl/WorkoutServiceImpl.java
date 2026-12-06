package com.bulkfit.service.impl;

import com.bulkfit.dto.ExerciseResponse;
import com.bulkfit.dto.WorkoutLogRequest;
import com.bulkfit.dto.WorkoutLogResponse;
import com.bulkfit.entity.Exercise;
import com.bulkfit.entity.User;
import com.bulkfit.entity.WorkoutLog;
import com.bulkfit.exception.BadRequestException;
import com.bulkfit.exception.ResourceNotFoundException;
import com.bulkfit.repository.ExerciseRepository;
import com.bulkfit.repository.UserRepository;
import com.bulkfit.repository.WorkoutLogRepository;
import com.bulkfit.security.UserPrincipal;
import com.bulkfit.service.UserService;
import com.bulkfit.service.WorkoutService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WorkoutServiceImpl implements WorkoutService {

    private final WorkoutLogRepository workoutLogRepository;
    private final ExerciseRepository exerciseRepository;
    private final UserRepository userRepository;
    private final UserService userService;

    private Long getCurrentUserId() {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext()
                .getAuthentication()
                .getPrincipal();
        return principal.getId();
    }

    @Override
    @Transactional
    public WorkoutLogResponse logWorkout(WorkoutLogRequest request) {
        Exercise exercise = exerciseRepository.findById(request.getExerciseId())
                .orElseThrow(() -> new ResourceNotFoundException("Exercise not found"));

        User userRef = userRepository.getReferenceById(getCurrentUserId());

        WorkoutLog log = WorkoutLog.builder()
                .user(userRef)
                .exercise(exercise)
                .sets(request.getSets())
                .reps(request.getReps())
                .weightKg(request.getWeightKg())
                .logDate(request.getLogDate() != null ? request.getLogDate() : LocalDate.now())
                .build();

        WorkoutLog saved = workoutLogRepository.save(log);
        return toResponse(saved);
    }

    @Override
    @Transactional
    public List<WorkoutLogResponse> logWorkoutBatch(List<WorkoutLogRequest> requests) {
        if (requests == null || requests.isEmpty()) {
            throw new BadRequestException("At least one set entry is required");
        }

        User userRef = userRepository.getReferenceById(getCurrentUserId());
        Set<Long> exerciseIds = requests.stream()
                .map(WorkoutLogRequest::getExerciseId)
                .collect(Collectors.toSet());

        Map<Long, Exercise> exerciseMap = exerciseRepository.findAllById(exerciseIds).stream()
                .collect(Collectors.toMap(Exercise::getId, Function.identity()));

        LocalDate today = LocalDate.now();
        List<WorkoutLog> logsToSave = requests.stream().map(req -> {
            Exercise exercise = exerciseMap.get(req.getExerciseId());
            if (exercise == null) {
                throw new ResourceNotFoundException("Exercise not found");
            }
            return WorkoutLog.builder()
                    .user(userRef)
                    .exercise(exercise)
                    .sets(req.getSets())
                    .reps(req.getReps())
                    .weightKg(req.getWeightKg())
                    .logDate(req.getLogDate() != null ? req.getLogDate() : today)
                    .build();
        }).collect(Collectors.toList());

        return workoutLogRepository.saveAll(logsToSave).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<WorkoutLogResponse> getRecentWorkouts(int limit) {
        User user = userService.getCurrentUserEntity();
        int safeLimit = Math.min(Math.max(limit, 1), 50);
        return workoutLogRepository.findByUserOrderByIdDesc(user, PageRequest.of(0, safeLimit)).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<WorkoutLogResponse> getTodayWorkouts() {
        User user = userService.getCurrentUserEntity();
        return workoutLogRepository.findByUserAndLogDateOrderByIdDesc(user, LocalDate.now()).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public void deleteWorkoutLog(Long id) {
        workoutLogRepository.deleteByIdAndUserId(id, getCurrentUserId());
    }

    private WorkoutLogResponse toResponse(WorkoutLog log) {
        return WorkoutLogResponse.builder()
                .id(log.getId())
                .exercise(ExerciseResponse.builder()
                        .id(log.getExercise().getId())
                        .name(log.getExercise().getName())
                        .targetMuscle(log.getExercise().getTargetMuscle())
                        .difficultyLevel(log.getExercise().getDifficultyLevel())
                        .build())
                .sets(log.getSets())
                .reps(log.getReps())
                .weightKg(log.getWeightKg())
                .logDate(log.getLogDate())
                .build();
    }
}