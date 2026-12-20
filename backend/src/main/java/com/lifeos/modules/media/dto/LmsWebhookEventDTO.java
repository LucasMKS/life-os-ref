package com.lifeos.modules.media.dto;

public record LmsWebhookEventDTO(
    String event,
    String userId,
    String mediaType,
    String mediaId,
    Integer seasonNumber,
    Integer episodeNumber,
    Double rating,
    Integer rewatchCount,
    String watchlistStatus,
    java.time.LocalDateTime watchedAt,
    java.util.UUID rewatchId
) {}
