package com.nexocampo.modules.diagnosis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexocampo.modules.evidence.EvidenceContentService;
import com.nexocampo.modules.evidence.EvidenceType;
import com.nexocampo.modules.farm.Plot;
import com.nexocampo.modules.farm.PlotRepository;
import com.nexocampo.modules.identity.User;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class DiagnosisServiceTest {

    private final DiagnosisRepository diagnosisRepository = mock(DiagnosisRepository.class);
    private final PlotRepository plotRepository = mock(PlotRepository.class);
    private final EvidenceContentService evidenceContentService = mock(EvidenceContentService.class);
    private final PlantDiseaseClassifier classifier = mock(PlantDiseaseClassifier.class);
    private final DiseaseCatalog catalog = new DiseaseCatalog(new ObjectMapper());
    private final DiagnosisService service = new DiagnosisService(
            diagnosisRepository, plotRepository, evidenceContentService, classifier, catalog,
            new DiseaseDiagnosisProperties("stub", "", Duration.ofSeconds(5), 0.6));

    private final User user = mock(User.class);
    private final Plot plot = mock(Plot.class);
    private final UUID userId = UUID.randomUUID();
    private final UUID plotId = UUID.randomUUID();
    private final UUID evidenceId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(user.getId()).thenReturn(userId);
        when(plot.getId()).thenReturn(plotId);
        when(plot.getCrop()).thenReturn("Soja safra 25/26");
        when(plotRepository.findByIdAndFarmOwnerId(plotId, userId)).thenReturn(Optional.of(plot));
        when(diagnosisRepository.save(any(Diagnosis.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void probableDiseaseWhenTheModelIsConfidentAndTheDiseaseIsInTheCatalog() {
        photo(EvidenceType.FOTO);
        when(classifier.classify(any())).thenReturn(
                new PlantDiseaseClassifier.Classification("soja", "ferrugem_asiatica", 0.91, "nexo-v1", false));

        DiagnosisService.DiagnosisResponse response = service.diagnose(evidenceId, null, user);

        assertThat(response.resultado()).isEqualTo(DiagnosisResult.DOENCA_PROVAVEL);
        assertThat(response.nomeDoenca()).isEqualTo("Ferrugem-asiática");
        assertThat(response.nomeCultura()).isEqualTo("Soja");
        assertThat(response.evidenciaId()).isEqualTo(evidenceId);
        assertThat(response.talhaoId()).isEqualTo(plotId);
        assertThat(response.simulado()).isFalse();
    }

    @Test
    void sendsTheCropRecognizedFromThePlotToTheModel() {
        photo(EvidenceType.FOTO);
        when(classifier.classify(any())).thenReturn(
                new PlantDiseaseClassifier.Classification("soja", "saudavel", 0.8, "nexo-v1", false));

        service.diagnose(evidenceId, null, user);

        ArgumentCaptor<PlantDiseaseClassifier.ClassificationRequest> request =
                ArgumentCaptor.forClass(PlantDiseaseClassifier.ClassificationRequest.class);
        verify(classifier).classify(request.capture());
        assertThat(request.getValue().crop()).isEqualTo("soja");
        assertThat(request.getValue().contentType()).isEqualTo("image/jpeg");
    }

    @Test
    void lowConfidenceIsInconclusiveAndKeepsNoDisease() {
        Diagnosis diagnosis = service.interpret(
                new PlantDiseaseClassifier.Classification("soja", "ferrugem_asiatica", 0.42, "nexo-v1", false), null);

        assertThat(diagnosis.getResult()).isEqualTo(DiagnosisResult.INCONCLUSIVO);
        assertThat(diagnosis.getDisease()).isNull();
    }

    @Test
    void diseaseOutsideTheCatalogIsInconclusive() {
        Diagnosis diagnosis = service.interpret(
                new PlantDiseaseClassifier.Classification("soja", "doenca_inventada", 0.99, "nexo-v1", false), null);

        assertThat(diagnosis.getResult()).isEqualTo(DiagnosisResult.INCONCLUSIVO);
    }

    @Test
    void healthyWhenTheModelSaysSo() {
        Diagnosis diagnosis = service.interpret(
                new PlantDiseaseClassifier.Classification("milho", "saudavel", 0.88, "nexo-v1", false), null);

        assertThat(diagnosis.getResult()).isEqualTo(DiagnosisResult.SAUDAVEL);
        assertThat(diagnosis.getCrop()).isEqualTo("milho");
    }

    @Test
    void confidenceOutsideZeroToOneIsAModelFailure() {
        assertThatThrownBy(() -> service.interpret(
                new PlantDiseaseClassifier.Classification("soja", "saudavel", 1.7, "nexo-v1", false), null))
                .isInstanceOf(DiseaseModelException.class);
    }

    @Test
    void onlyPhotosAreAnalysed() {
        photo(EvidenceType.AUDIO);

        assertThatThrownBy(() -> service.diagnose(evidenceId, null, user))
                .hasMessage("Só fotos podem ser analisadas");
        verifyNoInteractions(classifier);
        verify(diagnosisRepository, never()).save(any());
    }

    @Test
    void rejectsCropsTheModelDoesNotKnow() {
        photo(EvidenceType.FOTO);

        assertThatThrownBy(() -> service.diagnose(evidenceId, new DiagnosisService.DiagnosisRequest("abacaxi"), user))
                .hasMessage("Cultura não suportada pelo modelo");
        verifyNoInteractions(classifier);
    }

    @Test
    void listingChecksThatThePlotBelongsToTheUser() {
        UUID otherPlot = UUID.randomUUID();
        when(plotRepository.findByIdAndFarmOwnerId(eq(otherPlot), eq(userId))).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.findByPlot(otherPlot, user)).hasMessage("Talhão não encontrado");
        verifyNoInteractions(diagnosisRepository);
    }

    private void photo(EvidenceType type) {
        when(evidenceContentService.read(evidenceId, user)).thenReturn(new EvidenceContentService.EvidenceContent(
                evidenceId, plotId, type, "folha.jpg", "image/jpeg", new byte[] {1, 2, 3}));
    }
}
