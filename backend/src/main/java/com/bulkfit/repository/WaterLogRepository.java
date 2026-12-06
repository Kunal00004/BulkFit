package com.bulkfit.repository;

import com.bulkfit.entity.User;
import com.bulkfit.entity.WaterLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface WaterLogRepository extends JpaRepository<WaterLog, Long> {

    List<WaterLog> findByUserAndLogDateOrderByIdDesc(User user, LocalDate logDate);

    @Modifying
    @Query("DELETE FROM WaterLog w WHERE w.id = :id AND w.user.id = :userId")
    int deleteByIdAndUserId(@Param("id") Long id, @Param("userId") Long userId);
}