package com.nexocampo.modules.evidence;

import com.nexocampo.modules.identity.User;
import java.io.IOException;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lê o arquivo de uma evidência para o dono da fazenda. Evidência de outra conta responde como inexistente,
 * para não revelar que o id existe.
 */
@Service
public class EvidenceContentService {

    private final EvidenceRepository evidenceRepository;
    private final FileStorage fileStorage;

    public EvidenceContentService(EvidenceRepository evidenceRepository, FileStorage fileStorage) {
        this.evidenceRepository = evidenceRepository;
        this.fileStorage = fileStorage;
    }

    @Transactional(readOnly = true)
    public EvidenceContent read(UUID evidenceId, User owner) {
        Evidence evidence = evidenceRepository.findByIdAndPlotFarmOwnerId(evidenceId, owner.getId())
                .orElseThrow(() -> new IllegalArgumentException("Evidência não encontrada"));
        try {
            return new EvidenceContent(
                    evidence.getId(),
                    evidence.getPlot().getId(),
                    evidence.getType(),
                    evidence.getOriginalName(),
                    evidence.getContentType(),
                    fileStorage.read(evidence.getStorageKey()));
        } catch (IOException exception) {
            throw new IllegalStateException("Não foi possível ler o arquivo da evidência", exception);
        }
    }

    public record EvidenceContent(
            UUID id, UUID plotId, EvidenceType type, String originalName, String contentType, byte[] bytes) {}
}
