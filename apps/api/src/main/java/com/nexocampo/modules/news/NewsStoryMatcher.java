package com.nexocampo.modules.news;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * A mesma pauta chega com URL e frase diferentes. A comparação usa o título,
 * que é o dado do veículo, e ignora a reescrita curta.
 */
final class NewsStoryMatcher {

    static final int HORAS = 48;

    private static final Set<String> PARADA = Set.of(
            "a", "o", "os", "as", "um", "uma", "uns", "umas", "de", "da", "do", "das", "dos",
            "e", "em", "no", "na", "nos", "nas", "para", "por", "com", "que", "se", "ou",
            "ao", "aos", "mais", "sobre", "entre", "apos", "ate", "seu", "sua", "seus", "suas",
            "como", "nao", "ja", "foi", "sao", "esta", "neste", "nesta", "hoje", "diz", "veja",
            "mostra", "aponta", "durante", "desde", "sem", "sob", "pelo", "pela", "pelos", "pelas",
            "the", "of", "and");

    private NewsStoryMatcher() {}

    static boolean sameStory(String leftTitle, OffsetDateTime leftAt, String rightTitle, OffsetDateTime rightAt) {
        if (leftAt == null || rightAt == null || leftTitle == null || rightTitle == null) {
            return false;
        }
        if (Math.abs(Duration.between(leftAt, rightAt).toHours()) > HORAS) {
            return false;
        }
        Set<String> left = tokens(leftTitle);
        Set<String> right = tokens(rightTitle);
        if (left.isEmpty() || right.isEmpty()) {
            return false;
        }
        int shared = 0;
        for (String token : left) {
            if (right.contains(token)) {
                shared++;
            }
        }
        int smaller = Math.min(left.size(), right.size());
        return shared >= 4 && shared * 10 >= smaller * 6;
    }

    /** O índice aponta para a cópia mais nova do grupo. A lista já vem da mais nova para a mais antiga. */
    static int[] principalOf(List<NewsItem> items) {
        int[] parent = new int[items.size()];
        for (int i = 0; i < items.size(); i++) {
            parent[i] = i;
        }
        for (int i = 0; i < items.size(); i++) {
            for (int j = i + 1; j < items.size(); j++) {
                NewsItem newer = items.get(i);
                NewsItem older = items.get(j);
                if (sameStory(newer.getTitulo(), newer.getPublicadoEm(), older.getTitulo(), older.getPublicadoEm())) {
                    union(parent, i, j);
                }
            }
        }
        int[] principal = new int[items.size()];
        for (int i = 0; i < items.size(); i++) {
            principal[i] = find(parent, i);
        }
        return principal;
    }

    static Set<String> tokens(String title) {
        String normalized = NewsFeedRanker.normalize(title);
        String cleaned = normalized.replaceAll("(?<=\\d),(?=\\d)", ".").replaceAll("[^a-z0-9.]+", " ");
        Set<String> tokens = new LinkedHashSet<>();
        for (String raw : cleaned.split(" ")) {
            if (raw.isBlank()) {
                continue;
            }
            String token = raw.length() > 4 && raw.endsWith("s") ? raw.substring(0, raw.length() - 1) : raw;
            boolean number = token.chars().anyMatch(Character::isDigit);
            if (!number && (token.length() < 3 || PARADA.contains(token))) {
                continue;
            }
            tokens.add(token);
        }
        return tokens;
    }

    private static void union(int[] parent, int left, int right) {
        int lead = find(parent, left);
        int other = find(parent, right);
        if (lead == other) {
            return;
        }
        if (lead < other) {
            parent[other] = lead;
        } else {
            parent[lead] = other;
        }
    }

    private static int find(int[] parent, int index) {
        int current = index;
        while (parent[current] != current) {
            parent[current] = parent[parent[current]];
            current = parent[current];
        }
        return current;
    }
}
