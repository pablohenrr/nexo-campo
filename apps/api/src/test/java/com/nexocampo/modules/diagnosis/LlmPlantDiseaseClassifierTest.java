package com.nexocampo.modules.diagnosis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexocampo.shared.ai.AiProviderException;
import com.nexocampo.shared.ai.OpenAiCompatibleClient;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class LlmPlantDiseaseClassifierTest {

    private final OpenAiCompatibleClient client = mock(OpenAiCompatibleClient.class);
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final DiseaseCatalog catalog = new DiseaseCatalog(objectMapper);
    private final LlmPlantDiseaseClassifier classifier =
            new LlmPlantDiseaseClassifier(client, catalog, objectMapper, "gemini-teste");
    private final PlantDiseaseClassifier.ClassificationRequest photo =
            new PlantDiseaseClassifier.ClassificationRequest(new byte[] {1, 2, 3}, "image/jpeg", "soja");

    @Test
    void readsTheModelAnswerWithSymptomsAndNextStep() {
        when(client.chatJson(anyString(), anyList(), anyString(), any(JsonNode.class))).thenReturn("""
                {"cultura":"soja","doenca":"ferrugem_asiatica","confianca":0.87,
                 "sintomas":"Pústulas marrons na face de baixo da folha.",
                 "recomendacao":"Confira o baixeiro de outras plantas do talhão."}
                """);

        PlantDiseaseClassifier.Classification result = classifier.classify(photo);

        assertThat(result.crop()).isEqualTo("soja");
        assertThat(result.disease()).isEqualTo("ferrugem_asiatica");
        assertThat(result.confidence()).isEqualTo(0.87);
        assertThat(result.model()).isEqualTo("ia:gemini-teste");
        assertThat(result.simulated()).isFalse();
        assertThat(result.symptoms()).startsWith("Pústulas");
        assertThat(result.nextStep()).contains("baixeiro");
    }

    @Test
    void promptListsTheCatalogAndTheInformedCrop() {
        String prompt = classifier.systemPrompt("soja");

        assertThat(prompt).contains("ferrugem_asiatica = Ferrugem-asiática", "tomate (Tomate)", "Cultura informada pelo produtor: soja (Soja)");
        assertThat(prompt).doesNotContain("{{");
        assertThat(classifier.systemPrompt(null)).contains("Cultura informada pelo produtor: não informada");
    }

    @Test
    void sendsThePhotoAsAnImagePart() {
        when(client.chatJson(anyString(), anyList(), eq("plant_disease_diagnosis"), any(JsonNode.class)))
                .thenReturn("{\"cultura\":\"\",\"doenca\":\"inconclusivo\",\"confianca\":0.2,\"sintomas\":\"\",\"recomendacao\":\"\"}");

        PlantDiseaseClassifier.Classification result = classifier.classify(photo);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<java.util.List<java.util.Map<String, Object>>> parts = ArgumentCaptor.forClass(java.util.List.class);
        verify(client).chatJson(anyString(), parts.capture(), anyString(), any(JsonNode.class));
        assertThat(parts.getValue()).anySatisfy(part -> assertThat(part).containsEntry("type", "image_url"));
        assertThat(result.crop()).isEqualTo("soja");
        assertThat(result.symptoms()).isNull();
    }

    @Test
    void providerFailureBecomesAModelUnavailableError() {
        when(client.chatJson(anyString(), anyList(), anyString(), any(JsonNode.class)))
                .thenThrow(new AiProviderException("O provedor de IA respondeu com erro 503"));

        assertThatThrownBy(() -> classifier.classify(photo)).isInstanceOf(DiseaseModelException.class);
    }

    @Test
    void answerOutsideTheFormatIsAModelError() {
        when(client.chatJson(anyString(), anyList(), anyString(), any(JsonNode.class))).thenReturn("não é json");

        assertThatThrownBy(() -> classifier.classify(photo)).isInstanceOf(DiseaseModelException.class);
    }
}
