package com.nexocampo.modules.news;

import java.net.URI;
import java.util.Arrays;
import java.util.Locale;
import java.util.stream.Collectors;

/** Endereço de feed ou de notícia: só HTTPS, sem usuário na URL, no host da fonte. */
final class NewsFeedAddress {

    private NewsFeedAddress() {}

    /** Tira âncora e rastreio. O id do vídeo do YouTube fica na query e não pode sair. */
    static String canonical(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.strip();
        int hash = value.indexOf('#');
        if (hash >= 0) {
            value = value.substring(0, hash);
        }
        int query = value.indexOf('?');
        if (query < 0) {
            return value;
        }
        String kept = Arrays.stream(value.substring(query + 1).split("&"))
                .filter(part -> !part.isBlank())
                .filter(part -> {
                    String key = part.split("=", 2)[0];
                    return !key.regionMatches(true, 0, "utm_", 0, 4) && !"p_auth".equalsIgnoreCase(key);
                })
                .collect(Collectors.joining("&"));
        return kept.isEmpty() ? value.substring(0, query) : value.substring(0, query) + "?" + kept;
    }

    static boolean article(String raw) {
        String path;
        try {
            path = URI.create(raw).getPath();
        } catch (IllegalArgumentException ex) {
            return false;
        }
        if (path == null || path.isBlank()) {
            return false;
        }
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.endsWith("/view")) {
            return false;
        }
        return !(lower.endsWith(".png")
                || lower.endsWith(".jpg")
                || lower.endsWith(".jpeg")
                || lower.endsWith(".gif")
                || lower.endsWith(".webp")
                || lower.endsWith(".pdf")
                || lower.endsWith(".xls")
                || lower.endsWith(".xlsx")
                || lower.endsWith(".doc")
                || lower.endsWith(".docx"));
    }

    static boolean allowed(String raw, String expectedHost) {
        if (raw == null || raw.isBlank() || expectedHost == null || expectedHost.isBlank()) {
            return false;
        }
        URI uri;
        try {
            uri = URI.create(raw.strip());
        } catch (IllegalArgumentException ex) {
            return false;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getUserInfo() != null || uri.getHost() == null) {
            return false;
        }
        return sameSite(uri.getHost(), expectedHost);
    }

    static boolean sameSite(String host, String expectedHost) {
        return stripWww(host).equalsIgnoreCase(stripWww(expectedHost));
    }

    private static String stripWww(String host) {
        String value = host == null ? "" : host.strip();
        return value.regionMatches(true, 0, "www.", 0, 4) ? value.substring(4) : value;
    }
}
