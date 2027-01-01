package com.lifeos.modules.reading.dto;

public record ReadingGoalDto(
    int year,
    int targetBooks,
    boolean configured
) {}
