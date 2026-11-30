package com.nexocampo.modules.evidence;

import com.nexocampo.modules.identity.User;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class EvidenceFileController {

    private final EvidenceContentService evidenceContentService;

    public EvidenceFileController(EvidenceContentService evidenceContentService) {
        this.evidenceContentService = evidenceContentService;
    }

    @GetMapping("/api/evidencias/{evidenciaId}/arquivo")
    public ResponseEntity<byte[]> download(@PathVariable UUID evidenciaId, @AuthenticationPrincipal User user) {
        EvidenceContentService.EvidenceContent content = evidenceContentService.read(evidenciaId, user);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(content.originalName()).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
                .body(content.bytes());
    }
}
