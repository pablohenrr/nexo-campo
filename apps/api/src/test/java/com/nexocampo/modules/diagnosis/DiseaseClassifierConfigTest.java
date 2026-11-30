package com.nexocampo.modules.diagnosis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexocampo.shared.ai.AiProperties;
import com.nexocampo.shared.ai.OpenAiCompatibleClient;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;

class DiseaseClassifierConfigTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final DiseaseCatalog catalog = new DiseaseCatalog(objectMapper);
    private final AiProperties ai = new AiProperties("openai-compatible", null, 3, null,
            new AiProperties.Chat("https://exemplo", "chave", "gemini-teste", true), null);

    @Test
    void autoUsesVisionWhenTheAiProviderIsConfigured() {
        assertThat(build("auto", mock(OpenAiCompatibleClient.class))).isInstanceOf(LlmPlantDiseaseClassifier.class);
    }

    @Test
    void autoFallsBackToTheSimulatedResultWithoutAiProvider() {
        assertThat(build("auto", null)).isInstanceOf(StubPlantDiseaseClassifier.class);
    }

    @Test
    void iaWithoutAiProviderFailsAtStartupWithAClearMessage() {
        assertThatThrownBy(() -> build("ia", null)).hasMessageContaining("AI_PROVIDER=openai-compatible");
    }

    @Test
    void unknownProviderIsRejected() {
        assertThatThrownBy(() -> build("magico", null)).hasMessageContaining("DOENCAS_PROVEDOR inválido");
    }

    @SuppressWarnings("unchecked")
    private PlantDiseaseClassifier build(String provider, OpenAiCompatibleClient client) {
        ObjectProvider<OpenAiCompatibleClient> clients = mock(ObjectProvider.class);
        when(clients.getIfAvailable()).thenReturn(client);
        return new DiseaseClassifierConfig().plantDiseaseClassifier(
                new DiseaseDiagnosisProperties(provider, "", Duration.ofSeconds(5), 0.6), catalog, objectMapper, ai, clients);
    }
}
