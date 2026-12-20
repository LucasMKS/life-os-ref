package com.lifeos.modules.media.dto;

public record RatingStatusDTO(
    String rating,
    String comment,
    Integer rewatchCount
) {}
