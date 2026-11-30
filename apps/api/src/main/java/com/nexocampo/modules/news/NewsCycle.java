package com.nexocampo.modules.news;

import java.time.OffsetDateTime;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class NewsCycle {

    private static final Logger log = LoggerFactory.getLogger(NewsCycle.class);

    private final NewsProperties properties;
    private final AllowlistedNewsFeedClient feeds;
    private final NewsIngestService ingest;
    private final NewsEditor editor;
    private final AtomicBoolean running = new AtomicBoolean(false);

    public NewsCycle(
            NewsProperties properties,
            AllowlistedNewsFeedClient feeds,
            NewsIngestService ingest,
            NewsEditor editor) {
        this.properties = properties;
        this.feeds = feeds;
        this.ingest = ingest;
        this.editor = editor;
    }

    public void run() {
        if (!running.compareAndSet(false, true)) {
            log.info("noticias_ciclo_em_andamento");
            return;
        }
        try {
            if (!properties.liveSources()) {
                log.info("noticias_ciclo fonte=stub");
                return;
            }
            OffsetDateTime now = OffsetDateTime.now();
            long apagadas = ingest.purge(now);
            editor.iniciarCiclo();
            int salvas = 0;
            for (NewsSource source : NewsSource.FONTES) {
                try {
                    int daFonte = feeds.fetch(source).map(xml -> ingest.ingest(source, xml, editor)).orElse(0);
                    salvas += daFonte;
                } catch (RuntimeException ex) {
                    log.warn("noticias_fonte_falhou fonte={}", source.id());
                }
            }
            log.info("noticias_ciclo novas={} apagadas={}", salvas, apagadas);
        } finally {
            running.set(false);
        }
    }
}
