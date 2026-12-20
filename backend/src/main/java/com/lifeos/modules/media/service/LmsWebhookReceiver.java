package com.lifeos.modules.media.service;

import com.lifeos.modules.media.dto.LmsWebhookEventDTO;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class LmsWebhookReceiver {
    private final JdbcTemplate jdbc;
    private final ReleaseRadarService radar;

    @Transactional
    public boolean receive(UUID id, LmsWebhookEventDTO event) {
        if (!valid(event)) return false;
        // O INSERT concorrente aguarda o commit. Se a aplicação falhar, o
        // rollback também remove o recibo e a próxima entrega poderá tentar.
        int inserted = jdbc.update(
                "INSERT INTO media.lms_received_events(event_id) VALUES (?) ON CONFLICT DO NOTHING", id);
        if (inserted == 1) radar.handleLmsWebhook(event);
        return true;
    }

    private boolean valid(LmsWebhookEventDTO event) {
        if (event == null || event.event() == null || !LmsSnapshot.identifier(event.userId())
                || !LmsSnapshot.identifier(event.mediaId())) return false;
        boolean series = "SERIES".equals(event.mediaType());
        boolean movie = "MOVIE".equals(event.mediaType());
        return switch (event.event()) {
            case "EPISODE_WATCHED", "EPISODE_UNWATCHED" -> series
                    && event.seasonNumber() != null && event.seasonNumber() >= 0
                    && event.episodeNumber() != null && event.episodeNumber() > 0;
            case "WATCHLIST_ADDED" -> (series || movie) && LmsSnapshot.validStatus(event.watchlistStatus());
            case "WATCHLIST_REMOVED" -> series || movie;
            case "SERIE_RATED" -> series;
            case "MOVIE_RATED" -> movie;
            default -> false;
        };
    }
}
