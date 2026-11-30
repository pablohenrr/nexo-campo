package com.nexocampo.modules.news;

import java.time.OffsetDateTime;

public record NewsDraft(String titulo, String resumoFeed) {}

record ParsedNews(String url, String titulo, String resumoFeed, OffsetDateTime publicadoEm) {

    NewsDraft draft() {
        return new NewsDraft(titulo, resumoFeed);
    }
}
