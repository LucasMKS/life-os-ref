package com.lifeos.modules.media.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.lifeos.modules.media.model.WatchedEpisode;
import java.time.LocalDateTime;
import java.util.*;

final class LmsSnapshot {
    private LmsSnapshot() {}

    private static final Set<String> FOLLOWED = Set.of("PLAN_TO_WATCH", "PLANNING", "WATCHING", "COMPLETED");

    static boolean validStatus(String status) {
        return status == null || FOLLOWED.contains(status);
    }

    static boolean identifier(String value) {
        return value != null && value.length() <= 64 && value.matches("[1-9][0-9]*");
    }

    static Map<String, String> watchlist(JsonNode rows, String field) {
        if (rows == null || !rows.isArray()) throw new IllegalArgumentException("Lista do LMS inválida");
        Map<String, String> result = new LinkedHashMap<>();
        for (JsonNode row : rows) {
            String id = row.path(field).asText("").trim();
            if (!identifier(id)) throw new IllegalArgumentException("Identificador inválido no LMS");
            JsonNode fieldStatus = row.get("status");
            String status = fieldStatus == null || fieldStatus.isNull() ? "PLAN_TO_WATCH"
                    : fieldStatus.asText("").toUpperCase(Locale.ROOT);
            if (!validStatus(status) && !"DROPPED".equals(status)) {
                throw new IllegalArgumentException("Status inválido no LMS");
            }
            String previous = result.put(id, status);
            if (previous != null && !previous.equals(status)) {
                throw new IllegalArgumentException("Status conflitantes no LMS");
            }
        }
        result.values().removeIf("DROPPED"::equals);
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
