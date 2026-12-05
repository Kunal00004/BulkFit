package com.bulkfit.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class FindOrCreateExerciseRequest {

    @NotBlank(message = "Exercise name is required")
    private String name;

    private String targetMuscle;
    private String difficultyLevel;
}