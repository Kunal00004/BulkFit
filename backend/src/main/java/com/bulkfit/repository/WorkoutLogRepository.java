package com.bulkfit.repository;

import com.bulkfit.entity.User;
import com.bulkfit.entity.WorkoutLog;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface WorkoutLogRepository extends JpaRepository<WorkoutLog, Long> {

    @EntityGraph(attributePaths = {"exercise"})
    List<WorkoutLog> findByUserAndLogDateOrderByIdDesc(User user, LocalDate logDate);

    @EntityGraph(attributePaths = {"exercise"})
    List<WorkoutLog> findByUserOrderByIdDesc(User user, Pageable pageable);

    @EntityGraph(attributePaths = {"exercise"})
    List<WorkoutLog> findByUserOrderByLogDateDesc(User user);

    @Modifying
    @Query("DELETE FROM WorkoutLog w WHERE w.id = :id AND w.user.id = :userId")
    int deleteByIdAndUserId(@Param("id") Long id, @Param("userId") Long userId);
}