package com.lifeos.modules.media.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifeos.modules.media.event.SerieRewatchEvent;
import com.lifeos.modules.media.model.SeriePreference;
import com.lifeos.modules.media.model.WatchedEpisode;
import com.lifeos.modules.media.repository.SeriePreferenceRepository;
import com.lifeos.modules.media.repository.WatchedEpisodeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class RewatchService {
    private final WebClient lmsFavoriteWebClient;
    private final WebClient lmsRatingWebClient;
    private final SeriePreferenceRepository preferences;
    private final WatchedEpisodeRepository episodes;
    private final ApplicationEventPublisher events;
    private final ObjectMapper json;

    private record Episode(int season, int number, LocalDateTime watchedAt, Double rating) {}
    private record Command(String action, UUID id, int previousCount) {}
    private record Result(UUID id, String state, int rewatchCount) {}

    public void start(String userId, String serieId, String auth) {
        var pref = preferences.findByUserIdAndSerieId(userId,serieId)
                .orElseGet(() -> SeriePreference.builder().userId(userId).serieId(serieId).build());
        if (pref.isRewatching()) return;
        var previous = episodes.findByUserIdAndSerieId(userId,serieId);
        String saved = snapshot(previous);
        var result = send(pref,auth,"START","ACTIVE");
        pref.setPreviousEpisodes(saved);
        pref.setActiveRewatchId(result.id());
        pref.setRewatchCount(result.rewatchCount());
        pref.setRewatching(true);
        preferences.save(pref);
        episodes.deleteAllInBatch(previous);
        events.publishEvent(new SerieRewatchEvent(userId,serieId));
    }

    public void cancel(String userId, String serieId, String auth) {
        var pref = preferences.findByUserIdAndSerieId(userId,serieId).orElse(null);
        if (pref == null || !pref.isRewatching()) return;
        if (pref.getActiveRewatchId() != null) {
            List<WatchedEpisode> previous = restore(pref);
            var result = send(pref,auth,"CANCEL","CANCELLED");
            episodes.deleteAllInBatch(episodes.findByUserIdAndSerieId(userId,serieId));
            episodes.saveAll(previous);
            pref.setRewatchCount(result.rewatchCount());
        } else {
            // Uma revisão antiga não tem cópia anterior. Nunca invente episódios assistidos.
            int count = Math.max(0,pref.getRewatchCount()-1);
            setCount(serieId,count,auth);
            pref.setRewatchCount(count);
        }
        close(pref);
    }

    public void complete(SeriePreference pref, String auth) {
        if (!pref.isRewatching()) return;
        if (pref.getActiveRewatchId()!=null) {
            pref.setRewatchCount(send(pref,auth,"COMPLETE","COMPLETED").rewatchCount());
        }
        close(pref);
    }

    public void resetCount(String userId, String serieId, String auth) {
        var pref = preferences.findByUserIdAndSerieId(userId,serieId)
                .orElseGet(() -> SeriePreference.builder().userId(userId).serieId(serieId).build());
        if (pref.isRewatching()) throw new IllegalStateException("Encerre a revisão antes de zerar o contador");
        setCount(serieId,0,auth);
        pref.setRewatchCount(0);
        preferences.save(pref);
    }

    private void close(SeriePreference pref) {
        pref.setRewatching(false);
        pref.setActiveRewatchId(null);
        pref.setPreviousEpisodes(null);
        preferences.save(pref);
    }

    private Result send(SeriePreference pref, String auth, String action, String state) {
        if (auth==null || auth.isBlank()) throw new IllegalStateException("Sessão do LMS ausente");
        var result = lmsFavoriteWebClient.post()
                .uri("/watched/episodes/serie/{id}/rewatches",pref.getSerieId())
                .header(HttpHeaders.AUTHORIZATION,auth)
                .header("X-Sync-Source","lifeos")
                .bodyValue(new Command(action,pref.getActiveRewatchId(),pref.getRewatchCount()))
                .retrieve().bodyToMono(Result.class).block(Duration.ofSeconds(8));
        if (result==null || result.id()==null || !state.equals(result.state()) || result.rewatchCount()<0
                || (pref.getActiveRewatchId()!=null && !pref.getActiveRewatchId().equals(result.id()))) {
            throw new IllegalStateException("O LMS não confirmou a revisão");
        }
        return result;
    }

    private void setCount(String serieId, int count, String auth) {
        if (auth==null || auth.isBlank()) throw new IllegalStateException("Sessão do LMS ausente");
        lmsRatingWebClient.patch()
                .uri(uri -> uri.path("/rate/series/{id}/rewatch").queryParam("rewatchCount",count).build(serieId))
                .header(HttpHeaders.AUTHORIZATION,auth)
                .header("X-Sync-Source","lifeos")
                .retrieve().toBodilessEntity().block(Duration.ofSeconds(8));
    }

    private String snapshot(List<WatchedEpisode> items) {
        try {
            return json.writeValueAsString(items.stream().map(ep->new Episode(ep.getSeasonNumber(),
                    ep.getEpisodeNumber(),ep.getWatchedAt(),ep.getRating())).toList());
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível preservar o progresso",e);
        }
    }

    private List<WatchedEpisode> restore(SeriePreference pref) {
        try {
            List<Episode> items = json.readValue(pref.getPreviousEpisodes(), new TypeReference<>() {});
            return items.stream().map(ep -> WatchedEpisode.builder().userId(pref.getUserId())
                    .serieId(pref.getSerieId()).seasonNumber(ep.season()).episodeNumber(ep.number())
                    .watchedAt(ep.watchedAt()).rating(ep.rating()).build()).toList();
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível recuperar o progresso",e);
        }
    }
}
