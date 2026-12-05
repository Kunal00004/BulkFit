package com.bulkfit.service.impl;

import com.bulkfit.dto.ExerciseResponse;
import com.bulkfit.entity.Exercise;
import com.bulkfit.enums.DifficultyLevel;
import com.bulkfit.repository.ExerciseRepository;
import com.bulkfit.service.ExerciseService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ExerciseServiceImpl implements ExerciseService {

    private final ExerciseRepository exerciseRepository;
    private volatile List<ExerciseResponse> cachedExercises;

    @Override
    public List<ExerciseResponse> getAllExercises() {
        if (cachedExercises != null && !cachedExercises.isEmpty()) {
            return cachedExercises;
        }

        List<ExerciseResponse> list = exerciseRepository.findAll().stream()
                .map(this::toResponse)
                .collect(Collectors.toList());

        if (!list.isEmpty()) {
            cachedExercises = list;
        }
        return list;
    }

    @Override
    @Transactional
    public ExerciseResponse findOrCreateExercise(String name, String targetMuscle, String difficultyLevel) {
        String cleanName = name.trim();
        Optional<Exercise> existing = exerciseRepository.findFirstByNameIgnoreCase(cleanName);
        if (existing.isPresent()) {
            return toResponse(existing.get());
        }

        DifficultyLevel level = DifficultyLevel.INTERMEDIATE;
        if (StringUtils.hasText(difficultyLevel)) {
            try {
                level = DifficultyLevel.valueOf(difficultyLevel.trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {
                level = DifficultyLevel.INTERMEDIATE;
            }
        }

        String muscle = StringUtils.hasText(targetMuscle) ? targetMuscle.trim() : "Full Body";

        Exercise saved = exerciseRepository.save(Exercise.builder()
                .name(cleanName)
                .targetMuscle(muscle)
                .difficultyLevel(level)
                .build());

        cachedExercises = null; // Clear RAM cache so dropdown stays in sync
        return toResponse(saved);
    }

    private ExerciseResponse toResponse(Exercise exercise) {
        return ExerciseResponse.builder()
                .id(exercise.getId())
                .name(exercise.getName())
                .targetMuscle(exercise.getTargetMuscle())
                .difficultyLevel(exercise.getDifficultyLevel())
                .build();
    }
}