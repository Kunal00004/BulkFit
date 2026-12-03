package com.bulkfit.repository;

import com.bulkfit.entity.DietLog;
import com.bulkfit.entity.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface DietLogRepository extends JpaRepository<DietLog, Long> {

    @EntityGraph(attributePaths = {"foodItem"})
    List<DietLog> findByUserAndLogDateOrderByIdDesc(User user, LocalDate logDate);

    @EntityGraph(attributePaths = {"foodItem"})
    List<DietLog> findByUserOrderByLogDateDesc(User user);

    @EntityGraph(attributePaths = {"foodItem"})
    List<DietLog> findTop5ByUserOrderByIdDesc(User user);

    @EntityGraph(attributePaths = {"foodItem"})
    List<DietLog> findByUserAndLogDateBetween(User user, LocalDate start, LocalDate end);
}