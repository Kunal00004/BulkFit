package com.bulkfit.controller;

import com.bulkfit.dto.ExerciseResponse;
import com.bulkfit.dto.FindOrCreateExerciseRequest;
import com.bulkfit.service.ExerciseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/exercises")
@RequiredArgsConstructor
public class ExerciseController {

    private final ExerciseService exerciseService;

    @GetMapping
    public ResponseEntity<List<ExerciseResponse>> getAll() {
        return ResponseEntity.ok(exerciseService.getAllExercises());
    }

    @PostMapping("/find-or-create")
    public ResponseEntity<ExerciseResponse> findOrCreate(@Valid @RequestBody FindOrCreateExerciseRequest request) {
        return ResponseEntity.ok(exerciseService.findOrCreateExercise(
                request.getName(),
                request.getTargetMuscle(),
                request.getDifficultyLevel()
        ));
    }
}