package com.nexocampo.modules.ingestion;

import com.nexocampo.modules.identity.User;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * Entrada de mensagens pelo app. O WhatsApp usa o mesmo {@link FieldMessageService}, então tudo o que
 * funciona aqui funciona lá.
 */
@RestController
@RequestMapping("/api/ingestao/mensagens")
public class FieldMessageController {

    private final FieldMessageService fieldMessageService;

    public FieldMessageController(FieldMessageService fieldMessageService) {
        this.fieldMessageService = fieldMessageService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public FieldMessageService.FieldMessageResponse receive(
            @RequestParam(name = "texto", required = false) String texto,
            @RequestPart(name = "arquivo", required = false) MultipartFile arquivo,
            @RequestHeader(name = "Idempotency-Key", required = false) UUID chaveEnvio,
            @AuthenticationPrincipal User user) {
        IncomingMedia media = IncomingMedia.fromUpload(arquivo);
        IncomingMessage message = chaveEnvio == null
                ? IncomingMessage.fromApp(texto, media)
                : IncomingMessage.fromApp(texto, media, user.getId(), chaveEnvio);
        return fieldMessageService.receive(user, message);
    }

    @GetMapping
    public List<FieldMessageService.FieldMessageResponse> findMine(@AuthenticationPrincipal User user) {
        return fieldMessageService.findMine(user);
    }
}
