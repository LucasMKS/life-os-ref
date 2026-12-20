package com.lifeos.modules.media.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.modules.media.dto.LmsWebhookEventDTO;
import com.lifeos.modules.media.dto.ReleaseRadarDTO;
import com.lifeos.modules.media.model.UserTrackedMedia;
import com.lifeos.modules.media.model.SeriePreference;
import com.lifeos.modules.media.model.WatchedEpisode;
import org.springframework.http.HttpStatus;
import org.springframework.web.reactive.function.client.ClientResponse;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;
import com.lifeos.modules.media.repository.*;
import org.junit.jupiter.api.Test;
import com.lifeos.modules.media.controller.MediaInternalWebhookController;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.*;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.*;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest(showSql=false,properties={
        "spring.jpa.hibernate.ddl-auto=update",
        "spring.sql.init.mode=always", "spring.sql.init.schema-locations=classpath:db/init-schemas.sql"
})
@AutoConfigureTestDatabase(replace=AutoConfigureTestDatabase.Replace.NONE)
@ContextConfiguration(classes=LmsDeliveryTest.Config.class)
@Transactional(propagation=Propagation.NOT_SUPPORTED)
class LmsDeliveryTest {
    @DynamicPropertySource
    static void isolatedDatabase(DynamicPropertyRegistry props) {
        String url = System.getenv("LIFEOS_MEDIA_TEST_URL");
        if (url != null && !url.matches("jdbc:postgresql://127[.]0[.]0[.]1:[0-9]+/lifeos_media_test")) {
            throw new IllegalArgumentException("Use o PostgreSQL local descartável lifeos_media_test");
        }
        props.add("spring.datasource.url", () -> url == null
                ? "jdbc:h2:mem:lms;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1" : url);
        props.add("spring.datasource.driver-class-name", () -> url == null ? "org.h2.Driver" : "org.postgresql.Driver");
        props.add("spring.datasource.username", () -> url == null ? "sa" : System.getenv("LIFEOS_MEDIA_TEST_USER"));
        props.add("spring.datasource.password", () -> url == null ? "" : System.getenv("LIFEOS_MEDIA_TEST_PASSWORD"));
    }

    @Configuration
    @EntityScan(basePackageClasses=UserTrackedMedia.class)
    @EnableJpaRepositories(basePackageClasses=UserTrackedMediaRepository.class)
    @Import({LmsWebhookReceiver.class,TrackedMediaSync.class})
    static class Config {
        @Bean ReleaseRadarService radar(WatchedEpisodeRepository history, SeriePreferenceRepository prefs,
                                         UserTrackedMediaRepository tracked, TrackedMediaSync sync) {
            return new ReleaseRadarService(null,null,null,new ObjectMapper(),null,null,history,prefs,tracked,sync,null);
        }
    }

    @Autowired LmsWebhookReceiver receiver;
    @Autowired UserTrackedMediaRepository rows;
    @Autowired WatchedEpisodeRepository history;
    @Autowired TrackedMediaSync tracking;
    @Autowired ReleaseRadarService radar;
    @Autowired PlatformTransactionManager transactions;
    @Autowired JdbcTemplate jdbc;
    @Autowired SeriePreferenceRepository prefs;

    private static final LocalDateTime DATE = LocalDateTime.of(2025,7,1,19,0);
    private LmsWebhookEventDTO episode(String name) {
        return new LmsWebhookEventDTO(name,"7","SERIES","42",1,2,null,null,null,DATE,null);
    }

    @Test void verifiesHttpContractBeforeTakingReceipt() throws Exception {
        var controller = new MediaInternalWebhookController(receiver);
        ReflectionTestUtils.setField(controller, "expectedInternalKey", "integration-test");
        var api = MockMvcBuilders.standaloneSetup(controller).build();
        String endpoint = "/api/v1/media/internal/webhook";
        String payload = """
                {"event":"WATCHLIST_ADDED","userId":"11","mediaType":"SERIES",
                 "mediaId":"42","watchlistStatus":"WATCHING"}
                """;
        var id = UUID.randomUUID();
        api.perform(post(endpoint).contentType("application/json").content(payload)
                .header("X-LMS-Event-Id", id)).andExpect(status().isUnauthorized());
        api.perform(post(endpoint).contentType("application/json").content(payload)
                .header("X-Internal-Key", "integration-test")).andExpect(status().isBadRequest());
        api.perform(post(endpoint).contentType("application/json").content(payload.replace("WATCHING","DROPPED"))
                .header("X-Internal-Key", "integration-test").header("X-LMS-Event-Id", id))
                .andExpect(status().isUnprocessableEntity());
        assertTrue(rows.findByUserId("11").isEmpty());
        api.perform(post(endpoint).contentType("application/json").content(payload)
                .header("X-Internal-Key", "integration-test").header("X-LMS-Event-Id", id))
                .andExpect(status().isOk());
        assertEquals("WATCHING", rows.findByUserId("11").get(0).getStatus());
    }

    @Test void concurrentAndLateRetriesDoNotUndoLaterActions() {
        UUID id = UUID.randomUUID();
        var watched = episode("EPISODE_WATCHED");
        var first = CompletableFuture.supplyAsync(() -> receiver.receive(id,watched));
        assertTrue(receiver.receive(id,watched));
        assertTrue(first.join());
        var saved = history.findByUserIdAndSerieId("7","42");
        assertEquals(1,saved.size());
        assertEquals(DATE,saved.get(0).getWatchedAt());
        receiver.receive(UUID.randomUUID(),episode("EPISODE_UNWATCHED"));
        assertTrue(receiver.receive(id,watched));
        assertTrue(history.findByUserIdAndSerieId("7","42").isEmpty());
    }

    @Test void invalidOrRolledBackDeliveryCanBeRetried() {
        UUID id = UUID.randomUUID();
        assertFalse(receiver.receive(id,episode("INVALID")));
        var event = new LmsWebhookEventDTO("SERIE_RATED","8","SERIES","42",null,null,8d,2,null,null,null);
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            assertTrue(receiver.receive(id,event));
            tx.setRollbackOnly();
        });
        assertTrue(rows.findByUserId("8").isEmpty());
        assertEquals(0,jdbc.queryForObject("select count(*) from media.lms_received_events where event_id=?",Integer.class,id));
        assertTrue(receiver.receive(id,event));
        assertEquals("COMPLETED",rows.findByUserId("8").get(0).getStatus());
    }

    @Test void independentKeysForMoviesShowsAndAccounts() {
        var movie = new ReleaseRadarDTO("42","Filme","MOVIE",null,"movie.jpg",null,null,null,null);
        var series = new ReleaseRadarDTO("42","Série","SERIES",null,"serie.jpg",null,null,null,null);
        tracking.reconcile("9",null,Map.of("42","PLAN_TO_WATCH"),Map.of("42","COMPLETED"),List.of(movie,series));
        tracking.reconcile("9",null,null,Map.of("42","COMPLETED"),List.of());
        assertEquals(2,radar.getEffectiveTrackedMediaForUser("9").size());
        assertTrue(radar.getEffectiveTrackedMediaForUser("10").isEmpty());
        assertEquals("Filme",rows.findByUserIdAndMediaType("9","MOVIE").get(0).getTitle());
        var removal = new LmsWebhookEventDTO("MOVIE_RATED","9","MOVIE","42",null,null,7d,null,null,null,null);
        receiver.receive(UUID.randomUUID(),removal);
        var remaining=rows.findByUserId("9");
        assertEquals(1,remaining.size());
        assertEquals("serie.jpg",remaining.get(0).getPosterPath());
        assertEquals("COMPLETED",remaining.get(0).getStatus());
        tracking.reconcile("9",null,Map.of("42","PLAN_TO_WATCH"),Map.of(),List.of(movie));
        assertEquals("MOVIE",rows.findByUserId("9").get(0).getMediaType());
    }

    @Test void replayUsesItsOwnProgressAndOlderEventsCannotRewriteIt() {
        var tx = new TransactionTemplate(transactions);
        var id = UUID.randomUUID();
        var responses = new ArrayDeque<>(List.of("FAILED","ACTIVE","CANCELLED"));
        var client = WebClient.builder().exchangeFunction(req -> {
            assertEquals("/watched/episodes/serie/81/rewatches",req.url().getPath());
            assertEquals("Bearer test",req.headers().getFirst("Authorization"));
            var state = responses.remove();
            if ("FAILED".equals(state)) return Mono.just(ClientResponse.create(HttpStatus.SERVICE_UNAVAILABLE).build());
            return Mono.just(ClientResponse.create(HttpStatus.OK).header("Content-Type","application/json")
                    .body("{\"state\":\""+state+"\",\"id\":\""+id+"\",\"rewatchCount\":"+("ACTIVE".equals(state)?2:1)+"}").build());
        }).build();
        var reviews = new RewatchService(client,client,prefs,history,event->{},new ObjectMapper().findAndRegisterModules());
        history.save(WatchedEpisode.builder().userId("10").serieId("81").seasonNumber(1)
                .episodeNumber(5).watchedAt(DATE).rating(8d).build());
        prefs.save(SeriePreference.builder().userId("10").serieId("81").rewatchCount(1).build());
        assertThrows(org.springframework.web.reactive.function.client.WebClientResponseException.class,
                ()->tx.executeWithoutResult(status->reviews.start("10","81","Bearer test")));
        assertEquals(1,history.findByUserIdAndSerieId("10","81").size());
        for (int i=0;i<2;i++) tx.executeWithoutResult(status->reviews.start("10","81","Bearer test"));
        assertEquals(2,prefs.findByUserIdAndSerieId("10","81").orElseThrow().getRewatchCount());
        var prior = new LmsWebhookEventDTO("EPISODE_WATCHED","10","SERIES","81",1,1,null,null,null,DATE,null);
        var during = new LmsWebhookEventDTO("EPISODE_WATCHED","10","SERIES","81",1,2,null,null,null,DATE,id);
        receiver.receive(UUID.randomUUID(),prior);
        assertTrue(history.findByUserIdAndSerieId("10","81").isEmpty());
        receiver.receive(UUID.randomUUID(),during);
        assertEquals(2,history.findByUserIdAndSerieId("10","81").get(0).getEpisodeNumber());
        tx.executeWithoutResult(status->reviews.cancel("10","81","Bearer test"));
        receiver.receive(UUID.randomUUID(),during);
        var restored = history.findByUserIdAndSerieId("10","81");
        assertEquals(1,restored.size());
        assertEquals(5,restored.get(0).getEpisodeNumber());
        assertEquals(DATE,restored.get(0).getWatchedAt());
        assertEquals(8d,restored.get(0).getRating());
        var pref = prefs.findByUserIdAndSerieId("10","81").orElseThrow();
        assertFalse(pref.isRewatching());
        assertEquals(1,pref.getRewatchCount());
        assertNull(pref.getActiveRewatchId());
        assertTrue(responses.isEmpty());
    }
}
