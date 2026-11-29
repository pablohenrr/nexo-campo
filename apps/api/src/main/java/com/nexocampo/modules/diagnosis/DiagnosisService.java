package com.nexocampo.modules.diagnosis;

import com.nexocampo.modules.evidence.EvidenceContentService;
import com.nexocampo.modules.evidence.EvidenceType;
import com.nexocampo.modules.farm.Plot;
import com.nexocampo.modules.farm.PlotRepository;
import com.nexocampo.modules.identity.User;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Passa a foto de um talhão pelo modelo de doenças e guarda a leitura junto da foto e do talhão.
 *
 * <p>O modelo é chamado fora de transação (pode levar segundos). Abaixo do limiar de confiança, ou com
 * doença fora do catálogo, o resultado é inconclusivo: a interface nunca mostra um palpite fraco como certeza.
 */
@Service
public class DiagnosisService {

    private static final Logger log = LoggerFactory.getLogger(DiagnosisService.class);

    private final DiagnosisRepository diagnosisRepository;
    private final PlotRepository plotRepository;
    private final EvidenceContentService evidenceContentService;
    private final PlantDiseaseClassifier classifier;
    private final DiseaseCatalog catalog;
    private final DiseaseDiagnosisProperties properties;

    public DiagnosisService(
            DiagnosisRepository diagnosisRepository,
            PlotRepository plotRepository,
            EvidenceContentService evidenceContentService,
            PlantDiseaseClassifier classifier,
            DiseaseCatalog catalog,
            DiseaseDiagnosisProperties properties) {
        this.diagnosisRepository = diagnosisRepository;
        this.plotRepository = plotRepository;
        this.evidenceContentService = evidenceContentService;
        this.classifier = classifier;
        this.catalog = catalog;
        this.properties = properties;
    }

    public DiagnosisResponse diagnose(UUID evidenceId, DiagnosisRequest request, User user) {
        EvidenceContentService.EvidenceContent photo = evidenceContentService.read(evidenceId, user);
        if (photo.type() != EvidenceType.FOTO) {
            throw new IllegalArgumentException("Só fotos podem ser analisadas");
        }
        Plot plot = plotRepository.findByIdAndFarmOwnerId(photo.plotId(), user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Talhão não encontrado"));

        String requestedCrop = request == null ? null : request.cultura();
        Optional<DiseaseCatalog.Crop> crop = requestedCrop == null || requestedCrop.isBlank()
                ? catalog.matchCrop(plot.getCrop())
                : Optional.of(catalog.findCrop(requestedCrop)
                        .orElseThrow(() -> new IllegalArgumentException("Cultura não suportada pelo modelo")));

        PlantDiseaseClassifier.Classification classification = classifier.classify(
                new PlantDiseaseClassifier.ClassificationRequest(
                        photo.bytes(), photo.contentType(), crop.map(DiseaseCatalog.Crop::id).orElse(null)));

        Diagnosis diagnosis = interpret(classification, crop.orElse(null));
        diagnosis.setPlot(plot);
        diagnosis.setEvidenceId(photo.id());
        diagnosis.setRequestedBy(user);
        Diagnosis saved = diagnosisRepository.save(diagnosis);
        log.info("diagnostico_registrado talhaoId={} resultado={} modelo={}",
                plot.getId(), saved.getResult(), saved.getModel());
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<DiagnosisResponse> findByPlot(UUID plotId, User owner) {
        plotRepository.findByIdAndFarmOwnerId(plotId, owner.getId())
                .orElseThrow(() -> new IllegalArgumentException("Talhão não encontrado"));
        return diagnosisRepository.findTop100ByPlotIdOrderByCreatedAtDesc(plotId)
                .stream().map(this::toResponse).toList();
    }

    public List<CatalogCrop> catalog() {
        return catalog.crops().stream()
                .map(crop -> new CatalogCrop(crop.id(), crop.nome(), crop.doencas().stream()
                        .map(disease -> new CatalogDisease(disease.id(), disease.nome()))
                        .toList()))
                .toList();
    }

    Diagnosis interpret(PlantDiseaseClassifier.Classification classification, DiseaseCatalog.Crop requestedCrop) {
        double confidence = classification.confidence();
        if (Double.isNaN(confidence) || confidence < 0 || confidence > 1) {
            throw new DiseaseModelException("O modelo de doenças respondeu uma confiança fora de 0 a 1.");
        }
        String cropId = catalog.findCrop(classification.crop())
                .map(DiseaseCatalog.Crop::id)
                .orElse(requestedCrop == null ? null : requestedCrop.id());
        String disease = classification.disease() == null ? null : classification.disease().strip().toLowerCase();

        Diagnosis diagnosis = new Diagnosis();
        diagnosis.setCrop(cropId);
        diagnosis.setConfidence(BigDecimal.valueOf(confidence).setScale(3, RoundingMode.HALF_UP));
        diagnosis.setModel(truncate(classification.model(), 80));
        diagnosis.setSimulated(classification.simulated());
        diagnosis.setSymptoms(truncateOrNull(classification.symptoms(), 1000));
        diagnosis.setNextStep(truncateOrNull(classification.nextStep(), 1000));

        boolean confident = confidence >= properties.limiarConfianca();
        if (confident && DiseaseCatalog.HEALTHY.equals(disease)) {
            diagnosis.setResult(DiagnosisResult.SAUDAVEL);
        } else if (confident && catalog.findDisease(cropId, disease).isPresent()) {
            diagnosis.setResult(DiagnosisResult.DOENCA_PROVAVEL);
            diagnosis.setDisease(disease);
        } else {
            diagnosis.setResult(DiagnosisResult.INCONCLUSIVO);
        }
        return diagnosis;
    }

    private DiagnosisResponse toResponse(Diagnosis diagnosis) {
        Optional<DiseaseCatalog.Crop> crop = catalog.findCrop(diagnosis.getCrop());
        String diseaseName = catalog.findDisease(diagnosis.getCrop(), diagnosis.getDisease())
                .map(DiseaseCatalog.Disease::nome)
                .orElse(null);
        return new DiagnosisResponse(
                diagnosis.getId(),
                diagnosis.getPlot().getId(),
                diagnosis.getEvidenceId(),
                diagnosis.getCrop(),
                crop.map(DiseaseCatalog.Crop::nome).orElse(null),
                diagnosis.getDisease(),
                diseaseName,
                diagnosis.getResult(),
                diagnosis.getConfidence(),
                diagnosis.getModel(),
                diagnosis.isSimulated(),
                diagnosis.getSymptoms(),
                diagnosis.getNextStep(),
                diagnosis.getCreatedAt());
    }

    private static String truncateOrNull(String value, int max) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String stripped = value.strip();
        return stripped.length() <= max ? stripped : stripped.substring(0, max);
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return "desconhecido";
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    public record DiagnosisRequest(@Size(max = 60) String cultura) {}

    public record DiagnosisResponse(
            UUID id,
            UUID talhaoId,
            UUID evidenciaId,
            String cultura,
            String nomeCultura,
            String doenca,
            String nomeDoenca,
            DiagnosisResult resultado,
            BigDecimal confianca,
            String modelo,
            boolean simulado,
            String sintomas,
            String recomendacao,
            OffsetDateTime criadoEm) {}

    public record CatalogCrop(String id, String nome, List<CatalogDisease> doencas) {}

    public record CatalogDisease(String id, String nome) {}
}
