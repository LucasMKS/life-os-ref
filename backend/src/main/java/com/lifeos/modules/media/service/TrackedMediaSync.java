package com.lifeos.modules.media.service;

import com.lifeos.modules.media.dto.ReleaseRadarDTO;
import com.lifeos.modules.media.model.UserTrackedMedia;
import com.lifeos.modules.media.repository.UserTrackedMediaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class TrackedMediaSync {
    private final UserTrackedMediaRepository repository;

    private record Key(String type, String id) {}

    // Um tipo ausente não foi consultado. Um mapa vazio é uma lista confirmada sem itens.
    @Transactional
    public int reconcile(String userId, String alias, Map<String,String> movies,
                         Map<String,String> series, List<ReleaseRadarDTO> releases) {
        Map<Key,String> wanted = new LinkedHashMap<>();
        if (movies != null) movies.forEach((id,status) -> wanted.put(new Key("MOVIE",id),status));
        if (series != null) series.forEach((id,status) -> wanted.put(new Key("SERIES",id),status));
        Map<Key,ReleaseRadarDTO> metadata = new HashMap<>();
        for (var release : releases) {
            metadata.putIfAbsent(new Key(release.type(),release.tmdbId()), release);
        }
        var rows = new ArrayList<>(repository.findByUserId(userId));
        if (alias != null && !alias.equals(userId)) rows.addAll(repository.findByUserId(alias));
        Map<Key,UserTrackedMedia> existing = new HashMap<>();
        List<UserTrackedMedia> removed = new ArrayList<>();
        for (var row : rows) {
            Key key = new Key(row.getMediaType(),row.getTmdbId());
            boolean consulted = ("MOVIE".equals(key.type()) && movies != null)
                    || ("SERIES".equals(key.type()) && series != null);
            if (!consulted) continue;
            if (!wanted.containsKey(key) || existing.putIfAbsent(key,row) != null) removed.add(row);
        }
        if (!removed.isEmpty()) repository.deleteAll(removed);

        List<UserTrackedMedia> added = new ArrayList<>();
        wanted.forEach((key,status) -> {
            var item = existing.get(key);
            if (item == null) {
                item = UserTrackedMedia.builder().tmdbId(key.id()).mediaType(key.type()).build();
                added.add(item);
            }
            item.setUserId(userId);
            item.setStatus(status);
            var release = metadata.get(key);
            if (release != null) {
                if (release.title() != null && !release.title().isBlank()) item.setTitle(release.title());
                if (release.posterUrl() != null && !release.posterUrl().isBlank()) item.setPosterPath(release.posterUrl());
            }
        });
        // As alterações em registros existentes são persistidas pelo JPA nesta transação.
        if (!added.isEmpty()) repository.saveAll(added);
        return removed.size();
    }

    @Transactional
    public void apply(String userId, String alias, String type, String id, String status, boolean following) {
        var current = repository.findByUserIdAndTmdbIdAndMediaType(userId,id,type);
        if (alias != null && !alias.equals(userId)) {
            var legacy = repository.findByUserIdAndTmdbIdAndMediaType(alias,id,type);
            if (!following || current.isPresent()) legacy.ifPresent(repository::delete);
            else current = legacy;
        }
        if (!following) {
            current.ifPresent(repository::delete);
            return;
        }
        var item = current.orElseGet(() -> UserTrackedMedia.builder().mediaType(type).tmdbId(id)
                .status("PLAN_TO_WATCH").build());
        item.setUserId(userId);
        if (status != null && !status.isBlank()) item.setStatus(status);
        repository.save(item);
    }
}
