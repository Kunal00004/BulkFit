package com.bulkfit.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

@Data
public class WaterLogRequest {

    @NotNull(message = "Water amount is required")
    @Min(value = 10, message = "Minimum water intake is 10 ml")
    @Max(value = 5000, message = "Maximum single entry is 5000 ml")
    private Integer amountMl;

    private LocalDate logDate;
}