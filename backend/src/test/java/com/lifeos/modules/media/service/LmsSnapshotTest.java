package com.lifeos.modules.media.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class LmsSnapshotTest {
    private final ObjectMapper json = new ObjectMapper();

    @Test void includesRatedSeriesButNotDroppedOnes() throws Exception {
        var result = LmsSnapshot.watchlist(json.readTree("""
            [{"serieId":42,"status":"COMPLETED"},{"serieId":"10","status":"DROPPED"},{"serieId":"3"}]
            """), "serieId");
        assertEquals(Map.of("42", "COMPLETED", "3", "PLAN_TO_WATCH"), result);
    }

    @Test void distinguishInvalidResponsesFromExplicitEmptyLists() throws Exception {
        assertTrue(LmsSnapshot.watchlist(json.readTree("[]"), "serieId").isEmpty());
        for (var invalid : new String[]{"{}", "null", "[{}]"}) {
            assertThrows(IllegalArgumentException.class, () -> LmsSnapshot.watchlist(json.readTree(invalid), "serieId"));
            assertThrows(IllegalArgumentException.class, () -> LmsSnapshot.progress(json.readTree(invalid), "7", "42", LocalDateTime.now()));
        }
    }

    @Test void rejectsTheWholeListWhenAnItemCannotBeReconciled() {
        for (var invalid : new String[]{
                "[{\"serieId\":42},{\"serieId\":false}]",
                "[{\"serieId\":42,\"status\":\"UNKNOWN\"}]",
                "[{\"serieId\":42},{\"serieId\":42,\"status\":\"DROPPED\"}]"}) {
            assertThrows(IllegalArgumentException.class, () -> LmsSnapshot.watchlist(json.readTree(invalid), "serieId"));
        }
    }

    @Test void onlyRecordedEpisodesCountAndKeepTheirDates() throws Exception {
        var rows = json.readTree("""
            [{"seasonNumber":1,"episodeNumber":2,"watchedAt":"2025-06-01T15:30:00"},
             {"seasonNumber":1,"episodeNumber":2}]
            """);
        var result = LmsSnapshot.progress(rows, "7", "42", LocalDateTime.now());
        assertEquals(1, result.size());
        assertEquals(2, result.get(0).getEpisodeNumber());
        assertEquals(LocalDateTime.parse("2025-06-01T15:30:00"), result.get(0).getWatchedAt());
    }
}
