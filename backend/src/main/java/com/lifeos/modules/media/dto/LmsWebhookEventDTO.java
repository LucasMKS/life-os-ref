package com.lifeos.modules.media.dto;

public record LmsWebhookEventDTO(
    String event,
    String userId,
    String mediaType,
    String mediaId,
    Integer seasonNumber,
    Integer episodeNumber,
    Double rating,
    Integer rewatchCount
) {}
