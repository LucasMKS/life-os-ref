package com.lifeos.modules.media.dto;

public record RecentWatchlistItemDTO(
    String id,
    String mediaType,
    String title,
    String posterPath,
    String addedAt
) {}
