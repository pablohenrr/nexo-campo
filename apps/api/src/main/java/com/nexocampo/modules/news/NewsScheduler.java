package com.nexocampo.modules.news;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(prefix = "app.noticias", name = "agendamento", havingValue = "true", matchIfMissing = true)
public class NewsScheduler {

    private static final Logger log = LoggerFactory.getLogger(NewsScheduler.class);

    private final NewsCycle cycle;

    public NewsScheduler(NewsCycle cycle) {
        this.cycle = cycle;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        Thread.ofVirtual().start(this::scheduled);
    }

    @Scheduled(cron = "${app.noticias.cron:0 */5 * * * *}", zone = "${app.time-zone:America/Sao_Paulo}")
    public void scheduled() {
        try {
            cycle.run();
        } catch (RuntimeException ex) {
            log.error("noticias_ciclo_falhou", ex);
        }
    }
}
