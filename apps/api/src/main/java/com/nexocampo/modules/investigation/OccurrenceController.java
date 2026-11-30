package com.nexocampo.modules.investigation;

import com.nexocampo.modules.identity.User;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/talhoes/{talhaoId}/ocorrencias")
public class OccurrenceController {

    private final OccurrenceService occurrenceService;

    public OccurrenceController(OccurrenceService occurrenceService) {
        this.occurrenceService = occurrenceService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OccurrenceService.OccurrenceResponse register(
            @PathVariable UUID talhaoId,
            @Valid @RequestBody OccurrenceService.OccurrenceRequest request,
            @AuthenticationPrincipal User user) {
        return occurrenceService.register(talhaoId, request, user);
    }

    @PutMapping("/{ocorrenciaId}")
    public OccurrenceService.OccurrenceResponse update(
            @PathVariable UUID talhaoId,
            @PathVariable UUID ocorrenciaId,
            @Valid @RequestBody OccurrenceService.OccurrenceRequest request,
            @AuthenticationPrincipal User user) {
        return occurrenceService.update(talhaoId, ocorrenciaId, request, user);
    }

    @DeleteMapping("/{ocorrenciaId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @PathVariable UUID talhaoId,
            @PathVariable UUID ocorrenciaId,
            @AuthenticationPrincipal User user) {
        occurrenceService.delete(talhaoId, ocorrenciaId, user);
    }

    @PatchMapping("/{ocorrenciaId}/situacao")
    public OccurrenceService.OccurrenceResponse changeStatus(
            @PathVariable UUID talhaoId,
            @PathVariable UUID ocorrenciaId,
            @Valid @RequestBody OccurrenceService.StatusRequest request,
            @AuthenticationPrincipal User user) {
        return occurrenceService.changeStatus(talhaoId, ocorrenciaId, request.situacao(), user);
    }

    @GetMapping
    public List<OccurrenceService.OccurrenceResponse> findByPlot(
            @PathVariable UUID talhaoId,
            @AuthenticationPrincipal User user) {
        return occurrenceService.findByPlot(talhaoId, user);
    }
}
