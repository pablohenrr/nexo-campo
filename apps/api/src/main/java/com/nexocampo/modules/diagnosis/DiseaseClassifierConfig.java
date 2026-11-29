package com.nexocampo.modules.diagnosis;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexocampo.shared.ai.AiProperties;
import com.nexocampo.shared.ai.OpenAiCompatibleClient;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Escolhe o adaptador do modelo de doenças por {@code app.doencas.provedor}:
 *
 * <ul>
 *   <li>{@code auto} (padrão): IA de visão quando o provedor de IA está configurado, senão simulado;</li>
 *   <li>{@code ia}: IA de visão; falha ao subir se o provedor de IA não estiver configurado;</li>
 *   <li>{@code http}: modelo próprio servido por HTTP;</li>
 *   <li>{@code stub}: resultado simulado, sem rede.</li>
 * </ul>
 */
@Configuration
public class DiseaseClassifierConfig {

    private static final Logger log = LoggerFactory.getLogger(DiseaseClassifierConfig.class);

    @Bean
    PlantDiseaseClassifier plantDiseaseClassifier(
            DiseaseDiagnosisProperties properties,
            DiseaseCatalog catalog,
            ObjectMapper objectMapper,
            AiProperties aiProperties,
            ObjectProvider<OpenAiCompatibleClient> aiClient) {
        String provider = properties.provedor().strip().toLowerCase(Locale.ROOT);
        OpenAiCompatibleClient client = aiClient.getIfAvailable();
        String model = aiProperties.chat() == null ? null : aiProperties.chat().model();
        PlantDiseaseClassifier classifier = switch (provider) {
            case "http" -> new HttpPlantDiseaseClassifier(properties);
            case "ia" -> {
                if (client == null) {
                    throw new IllegalStateException(
                            "DOENCAS_PROVEDOR=ia exige AI_PROVIDER=openai-compatible e AI_CHAT_API_KEY");
                }
                yield new LlmPlantDiseaseClassifier(client, catalog, objectMapper, model);
            }
            case "auto" -> client != null
                    ? new LlmPlantDiseaseClassifier(client, catalog, objectMapper, model)
                    : new StubPlantDiseaseClassifier(catalog);
            case "stub" -> new StubPlantDiseaseClassifier(catalog);
            default -> throw new IllegalStateException(
                    "DOENCAS_PROVEDOR inválido: " + properties.provedor() + " (use auto, ia, http ou stub)");
        };
        log.info("modelo_doencas provedor={} adaptador={}", provider, classifier.getClass().getSimpleName());
        return classifier;
    }
}
