package com.nexocampo.modules.news;

import java.time.Duration;

public enum NewsWindow {
    /** O teto só evita uma resposta enorme. Quem decide o que aparece é a data. */
    H24("24h", Duration.ofHours(24), 300),
    D7("7d", Duration.ofDays(7), 1_000);

    private final String query;
    private final Duration duration;
    private final int limit;

    NewsWindow(String query, Duration duration, int limit) {
        this.query = query;
        this.duration = duration;
        this.limit = limit;
    }

    public String query() {
        return query;
    }

    public Duration duration() {
        return duration;
    }

    public int limit() {
        return limit;
    }

    public static NewsWindow fromQuery(String value) {
        if (value == null || value.isBlank() || H24.query.equals(value)) {
            return H24;
        }
        if (D7.query.equals(value)) {
            return D7;
        }
        throw new IllegalArgumentException("A janela é 24h ou 7d");
    }
}
