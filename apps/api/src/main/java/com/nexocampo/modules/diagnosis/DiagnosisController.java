package com.nexocampo.modules.diagnosis;

import com.nexocampo.modules.identity.User;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DiagnosisController {

    private final DiagnosisService diagnosisService;

    public DiagnosisController(DiagnosisService diagnosisService) {
        this.diagnosisService = diagnosisService;
    }

    @PostMapping("/api/evidencias/{evidenciaId}/diagnosticos")
    @ResponseStatus(HttpStatus.CREATED)
    public DiagnosisService.DiagnosisResponse diagnose(
            @PathVariable UUID evidenciaId,
            @Valid @RequestBody(required = false) DiagnosisService.DiagnosisRequest request,
            @AuthenticationPrincipal User user) {
        return diagnosisService.diagnose(evidenciaId, request, user);
    }

    @GetMapping("/api/talhoes/{talhaoId}/diagnosticos")
    public List<DiagnosisService.DiagnosisResponse> findByPlot(
            @PathVariable UUID talhaoId, @AuthenticationPrincipal User user) {
        return diagnosisService.findByPlot(talhaoId, user);
    }

    @GetMapping("/api/diagnosticos/catalogo")
    public List<DiagnosisService.CatalogCrop> catalog() {
        return diagnosisService.catalog();
    }
}
