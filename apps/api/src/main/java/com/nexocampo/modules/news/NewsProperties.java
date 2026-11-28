package com.nexocampo.modules.news;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.noticias")
public record NewsProperties(boolean agendamento, String fontes, String cron, Duration timeout) {

    public NewsProperties {
        if (fontes == null || fontes.isBlank()) {
            fontes = "stub";
        }
        if (cron == null || cron.isBlank()) {
            cron = "0 */5 * * * *";
        }
        if (timeout == null) {
            timeout = Duration.ofSeconds(15);
        }
    }

    public boolean liveSources() {
        return "reais".equalsIgnoreCase(fontes);
    }
}
