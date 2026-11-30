package com.nexocampo.modules.diagnosis;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configuração do modelo de doenças em plantas.
 *
 * @param provedor        {@code stub} (sem rede, resultado simulado) ou {@code http} (modelo servido por HTTP)
 * @param url             endereço completo do endpoint de classificação quando {@code provedor=http}
 * @param timeout         tempo máximo de resposta do modelo
 * @param limiarConfianca abaixo deste valor o resultado é tratado como inconclusivo
 */
@ConfigurationProperties(prefix = "app.doencas")
public record DiseaseDiagnosisProperties(String provedor, String url, Duration timeout, Double limiarConfianca) {

    public DiseaseDiagnosisProperties {
        if (provedor == null || provedor.isBlank()) {
            provedor = "stub";
        }
        if (url == null) {
            url = "";
        }
        if (timeout == null) {
            timeout = Duration.ofSeconds(30);
        }
        if (limiarConfianca == null) {
            limiarConfianca = 0.6;
        }
    }
}
