package com.bulkfit.repository;

import com.bulkfit.entity.DietLog;
import com.bulkfit.entity.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    @Modifying
    @Query("DELETE FROM DietLog d WHERE d.id = :id AND d.user.id = :userId")
    int deleteByIdAndUserId(@Param("id") Long id, @Param("userId") Long userId);
}