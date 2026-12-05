package com.bulkfit.repository;

import com.bulkfit.entity.Exercise;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ExerciseRepository extends JpaRepository<Exercise, Long> {
    Optional<Exercise> findFirstByNameIgnoreCase(String name);
}