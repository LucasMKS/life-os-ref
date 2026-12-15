package com.lifeos.modules.media.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.lifeos.modules.media.model.WatchedEpisode;
import java.time.LocalDateTime;
import java.util.*;

final class LmsSnapshot {
    private LmsSnapshot() {}

    static Map<String, String> watchlist(JsonNode rows, String field) {
        if (!rows.isArray()) throw new IllegalArgumentException("Lista do LMS inválida");
        Map<String, String> result = new LinkedHashMap<>();
        for (JsonNode row : rows) {
            String id = row.path(field).asText("").trim();
            if (id.isBlank()) throw new IllegalArgumentException("Identificador ausente no LMS");
            String status = row.path("status").asText("PLAN_TO_WATCH").toUpperCase(Locale.ROOT);
            if (!"DROPPED".equals(status)) result.put(id, status);
        }
        return result;
    }

    static List<WatchedEpisode> progress(JsonNode rows, String userId, String serieId, LocalDateTime now) {
        if (rows == null || !rows.isArray()) throw new IllegalArgumentException("Histórico incompleto");
        Map<String, WatchedEpisode> result = new LinkedHashMap<>();
        for (JsonNode row : rows) {
            int season = row.path("seasonNumber").asInt(-1);
            int episode = row.path("episodeNumber").asInt(-1);
            if (season < 0 || episode < 1 || !serieId.equals(row.path("serieId").asText(serieId))) {
                throw new IllegalArgumentException("Episódio inválido");
            }
            String date = row.path("watchedAt").asText("");
            result.putIfAbsent(season + "-" + episode, WatchedEpisode.builder().userId(userId)
                    .serieId(serieId).seasonNumber(season).episodeNumber(episode)
                    .watchedAt(date.isBlank() ? now : LocalDateTime.parse(date)).build());
        }
        return List.copyOf(result.values());
    }
}
