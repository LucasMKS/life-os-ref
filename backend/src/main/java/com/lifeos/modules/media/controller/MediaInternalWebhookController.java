package com.lifeos.modules.media.controller;

import com.lifeos.modules.media.dto.LmsWebhookEventDTO;
import com.lifeos.modules.media.service.LmsWebhookReceiver;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Endpoint interno chamado pelo LMS Filmes na rede Docker para sincronização em tempo real
 * (episódios assistidos/desmarcados, watchlist e avaliações/rewatch).
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/media/internal")
@RequiredArgsConstructor
public class MediaInternalWebhookController {

    private final LmsWebhookReceiver receiver;

    @Value("${app.internal-sync-key:${jwt.secret:}}")
    private String expectedInternalKey;

    @PostMapping("/webhook")
    public ResponseEntity<Void> handleWebhook(
            @RequestHeader(value = "X-Internal-Key", required = false) String providedKey,
            @RequestHeader(value = "X-LMS-Event-Id", required = false) java.util.UUID eventId,
            @RequestBody LmsWebhookEventDTO event) {

        if (expectedInternalKey == null || expectedInternalKey.isBlank() || providedKey == null || providedKey.isBlank()) {
            log.warn("Webhook interno rejeitado: chave ausente.");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        boolean valid = MessageDigest.isEqual(
                expectedInternalKey.getBytes(StandardCharsets.UTF_8),
                providedKey.getBytes(StandardCharsets.UTF_8)
        );
        if (!valid) {
            log.warn("Webhook interno rejeitado: chave inválida.");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        if (eventId == null) return ResponseEntity.badRequest().build();
        if (!receiver.receive(eventId, event)) return ResponseEntity.unprocessableEntity().build();
        return ResponseEntity.ok().build();
    }
}
