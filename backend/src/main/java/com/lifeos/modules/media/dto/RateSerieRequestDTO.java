package com.lifeos.modules.media.dto;

public record RateSerieRequestDTO(
    String serieId,
    Double rating,
    String title,
    String posterPath,
    String comment,
    Integer rewatchCount
) {}
