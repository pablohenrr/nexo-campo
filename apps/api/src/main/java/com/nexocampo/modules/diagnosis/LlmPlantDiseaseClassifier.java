package com.nexocampo.modules.diagnosis;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexocampo.shared.ai.AiProviderException;
import com.nexocampo.shared.ai.OpenAiCompatibleClient;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.core.io.ClassPathResource;

/**
 * Lê a foto com um modelo de visão (Gemini pelo formato da OpenAI, o mesmo provedor da ingestão).
 * O prompt limita a resposta às doenças do catálogo; o {@link DiagnosisService} ainda confere o id e o
 * limiar de confiança antes de chamar algo de doença provável.
 */
public class LlmPlantDiseaseClassifier implements PlantDiseaseClassifier {

    static final String PROMPT_PATH = "ai/plant-disease.prompt.md";
    static final String SCHEMA_PATH = "ai/plant-disease.schema.json";
    private static final String SCHEMA_NAME = "plant_disease_diagnosis";

    private final OpenAiCompatibleClient client;
    private final DiseaseCatalog catalog;
    private final ObjectMapper objectMapper;
    private final String model;
    private final String promptTemplate;
    private final JsonNode schema;

    public LlmPlantDiseaseClassifier(
            OpenAiCompatibleClient client, DiseaseCatalog catalog, ObjectMapper objectMapper, String model) {
        this.client = client;
        this.catalog = catalog;
        this.objectMapper = objectMapper;
        this.model = model == null || model.isBlank() ? "ia-visao" : model;
        this.promptTemplate = readResource(PROMPT_PATH);
        try {
            this.schema = objectMapper.readTree(readResource(SCHEMA_PATH));
        } catch (IOException exception) {
            throw new UncheckedIOException("Schema de diagnóstico inválido: " + SCHEMA_PATH, exception);
        }
    }

    @Override
    public Classification classify(ClassificationRequest request) {
        String json;
        try {
            json = client.chatJson(
                    systemPrompt(request.crop()),
                    List.of(
                            OpenAiCompatibleClient.textPart("Foto enviada pelo produtor para análise de doença."),
                            OpenAiCompatibleClient.imagePart(request.image(), request.contentType())),
                    SCHEMA_NAME,
                    schema);
        } catch (AiProviderException exception) {
            throw new DiseaseModelException("A análise da foto não respondeu agora. Tente de novo em instantes.", exception);
        }
        Answer answer;
        try {
            answer = objectMapper.readValue(json, Answer.class);
        } catch (IOException exception) {
            throw new DiseaseModelException("A análise da foto respondeu fora do formato esperado.", exception);
        }
        if (answer.doenca() == null || answer.confianca() == null) {
            throw new DiseaseModelException("A análise da foto respondeu sem doença ou confiança.");
        }
        String crop = answer.cultura() == null || answer.cultura().isBlank() ? request.crop() : answer.cultura();
        return new Classification(
                crop,
                answer.doenca(),
                answer.confianca(),
                "ia:" + model,
                false,
                blankToNull(answer.sintomas()),
                blankToNull(answer.recomendacao()));
    }

    String systemPrompt(String crop) {
        String list = catalog.crops().stream()
                .map(item -> "- " + item.id() + " (" + item.nome() + "): " + item.doencas().stream()
                        .map(disease -> disease.id() + " = " + disease.nome())
                        .collect(Collectors.joining("; ")))
                .collect(Collectors.joining("\n"));
        String informed = catalog.findCrop(crop)
                .map(item -> item.id() + " (" + item.nome() + ")")
                .orElse("não informada");
        return promptTemplate.replace("{{catalog}}", list).replace("{{crop}}", informed);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static String readResource(String path) {
        try (InputStream input = new ClassPathResource(path).getInputStream()) {
            return new String(input.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException exception) {
            throw new UncheckedIOException("Recurso de IA não encontrado: " + path, exception);
        }
    }

    record Answer(String cultura, String doenca, Double confianca, String sintomas, String recomendacao) {}
}
