package com.lifeos.modules.media.dto;

public record SeasonRatingDTO(
    Integer seasonNumber,
    Double rating,
    String comment
) {}
