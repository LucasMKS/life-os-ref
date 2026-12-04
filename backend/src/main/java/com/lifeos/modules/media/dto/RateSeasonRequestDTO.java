package com.lifeos.modules.media.dto;

public record RateSeasonRequestDTO(
    String serieId,
    Integer seasonNumber,
    Double rating,
    String comment
) {}
