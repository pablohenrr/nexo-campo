package com.nexocampo.modules.news;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

@Component
public class AllowlistedNewsFeedClient {

    static final int MAX_BYTES = 1_000_000;

    private static final Logger log = LoggerFactory.getLogger(AllowlistedNewsFeedClient.class);

    private final NewsProperties properties;
    private final HttpClient http;

    public AllowlistedNewsFeedClient(NewsProperties properties) {
        this.properties = properties;
        this.http = HttpClient.newBuilder()
                .followRedirects(HttpClient.Redirect.NEVER)
                .connectTimeout(java.time.Duration.ofSeconds(10))
                .build();
    }

    public Optional<String> fetch(NewsSource source) {
        if (!NewsFeedAddress.allowed(source.feedUrl(), source.host())) {
            log.warn("noticias_feed_recusado fonte={}", source.id());
            return Optional.empty();
        }
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(source.feedUrl()))
                    .timeout(properties.timeout())
                    .header("User-Agent", "NEXO-Campo/1.0")
                    .header("Accept", "application/rss+xml, application/atom+xml, application/xml, text/xml")
                    .GET()
                    .build();
            HttpResponse<byte[]> response = http.send(request, HttpResponse.BodyHandlers.ofByteArray());
            Optional<String> body = bodyOf(response.statusCode(), response.body());
            if (body.isEmpty()) {
                int bytes = response.body() == null ? 0 : response.body().length;
                log.warn("noticias_feed_vazio fonte={} status={} bytes={}", source.id(), response.statusCode(), bytes);
            }
            return body;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("noticias_feed_interrompido fonte={}", source.id());
            return Optional.empty();
        } catch (Exception ex) {
            log.warn("noticias_feed_falhou fonte={} tipo={}", source.id(), ex.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    static Optional<String> bodyOf(int status, byte[] body) {
        if (status != 200 || body == null || body.length == 0 || body.length > MAX_BYTES) {
            return Optional.empty();
        }
        return Optional.of(new String(body, StandardCharsets.UTF_8));
    }
}
