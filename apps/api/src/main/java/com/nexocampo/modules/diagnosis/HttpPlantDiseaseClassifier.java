package com.nexocampo.modules.diagnosis;

import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Chama o modelo de doenças servido por HTTP. Contrato em {@code docs/api/diagnostico-doencas.md}:
 * {@code POST multipart} com {@code imagem} e {@code cultura} opcional; resposta JSON com
 * {@code cultura}, {@code doenca}, {@code confianca} e {@code modelo}.
 */
public class HttpPlantDiseaseClassifier implements PlantDiseaseClassifier {

    private final RestClient client;
    private final String url;

    public HttpPlantDiseaseClassifier(DiseaseDiagnosisProperties properties) {
        if (properties.url().isBlank()) {
            throw new IllegalStateException("Defina DOENCAS_MODELO_URL para usar app.doencas.provedor=http");
        }
        HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(properties.timeout());
        this.client = RestClient.builder()
                .requestFactory(requestFactory)
                .defaultHeader(HttpHeaders.USER_AGENT, "NEXO-Campo/1.0")
                .build();
        this.url = properties.url();
    }

    @Override
    public Classification classify(ClassificationRequest request) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        HttpHeaders imageHeaders = new HttpHeaders();
        imageHeaders.setContentType(MediaType.parseMediaType(request.contentType()));
        body.add("imagem", new HttpEntity<>(new NamedImage(request.image()), imageHeaders));
        if (request.crop() != null) {
            body.add("cultura", request.crop());
        }
        ModelResponse response;
        try {
            response = client.post()
                    .uri(url)
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(ModelResponse.class);
        } catch (RestClientException exception) {
            throw new DiseaseModelException("O modelo de doenças não respondeu. Tente de novo em instantes.", exception);
        }
        if (response == null || response.doenca() == null || response.confianca() == null) {
            throw new DiseaseModelException("O modelo de doenças respondeu sem doença ou confiança.");
        }
        String model = response.modelo() == null || response.modelo().isBlank() ? "modelo-http" : response.modelo();
        return new Classification(response.cultura(), response.doenca(), response.confianca(), model, false,
                response.sintomas(), response.recomendacao());
    }

    record ModelResponse(
            String cultura, String doenca, Double confianca, String modelo, String sintomas, String recomendacao) {}

    /** O multipart só envia o campo como arquivo quando o recurso tem nome. */
    private static final class NamedImage extends ByteArrayResource {
        NamedImage(byte[] bytes) {
            super(bytes);
        }

        @Override
        public String getFilename() {
            return "foto";
        }
    }
}
