package com.lifeos.modules.media.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.modules.media.model.UserTrackedMedia;
import com.lifeos.modules.media.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.http.*;
import org.springframework.web.reactive.function.client.*;
import reactor.core.publisher.Mono;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class LmsSyncTest {
    final UserTrackedMediaRepository tracked = mock(UserTrackedMediaRepository.class);
    final WatchedEpisodeRepository history = mock(WatchedEpisodeRepository.class);
    final SeriePreferenceRepository prefs = mock(SeriePreferenceRepository.class);
    final List<String> requests = new ArrayList<>();

    private ReleaseRadarService radar(String response, HttpStatus progress) {
        WebClient client = WebClient.builder().exchangeFunction(request -> {
            assertEquals("Bearer demo", request.headers().getFirst("Authorization"));
            String path = request.url().getPath();
            requests.add(path);
            boolean list = path.equals("/watchlist/series");
            if (path.equals("/watchlist/movies") || path.equals("/rate/series/status/batch")) {
                return Mono.just(ClientResponse.create(HttpStatus.OK).header("Content-Type","application/json")
                        .body(path.equals("/watchlist/movies") ? "[]" : "{}").build());
            }
            return Mono.just(ClientResponse.create(list ? HttpStatus.OK : progress)
                    .header("Content-Type", "application/json")
                    .body(list ? response : "{}").build());
        }).build();
        return new ReleaseRadarService(null, client, client, new ObjectMapper(), null, null, history, prefs, tracked, new TrackedMediaSync(tracked), null);
    }

    @Test void invalidSnapshotIsNotARemoval() {
        var result = radar("{}", HttpStatus.OK).syncWithLmsFilmes("7", "Bearer demo");
        assertEquals(false, result.get("synced"));
        verifyNoInteractions(history, tracked);
    }

    @Test void validEmptySnapshotStopsTrackingWithoutDeletingProgress() {
        var item = UserTrackedMedia.builder().userId("7").mediaType("SERIES").tmdbId("42").status("COMPLETED").build();
        when(tracked.findByUserId("7")).thenReturn(List.of(item));
        var result = radar("[]", HttpStatus.OK).syncWithLmsFilmes("7", "Bearer demo");
        assertEquals(true, result.get("synced"));
        verify(tracked).deleteAll(List.of(item));
        verifyNoInteractions(history);
    }

    @Test void missingOrUnavailableBatchNeverErasesEpisodes() {
        for (HttpStatus status : List.of(HttpStatus.SERVICE_UNAVAILABLE, HttpStatus.OK)) {
            requests.clear();
            var service = radar("""
                [{"serieId":"42","status":"COMPLETED"},{"serieId":"11","status":"WATCHING"}]
                """, status);
            assertEquals(false, service.syncWithLmsFilmes("7", "Bearer demo").get("synced"));
            assertEquals(List.of("/watchlist/series", "/watchlist/movies", "/rate/series/status/batch", "/watched/episodes/progress"), requests);
            verifyNoInteractions(history);
        }
    }
}
