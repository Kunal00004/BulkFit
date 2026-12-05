package com.bulkfit.service;

import com.bulkfit.dto.ExerciseResponse;

import java.util.List;

public interface ExerciseService {
    List<ExerciseResponse> getAllExercises();
    ExerciseResponse findOrCreateExercise(String name, String targetMuscle, String difficultyLevel);
}