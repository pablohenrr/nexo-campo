package com.nexocampo.modules.news;

import java.text.Normalizer;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Ordenação do feed na leitura, sem modelo. Cada item é notado sozinho.
 * O padrão de etapas (filtro, nota, seleção) segue o algoritmo aberto do xAI
 * em github.com/xai-org/x-algorithm, licença Apache 2.0.
 */
final class NewsFeedRanker {

    private static final int CROP_BOOST_MINUTES = 180;

    private static final Map<String, String> ESTADOS = Map.ofEntries(
            Map.entry("ac", "acre"),
            Map.entry("al", "alagoas"),
            Map.entry("ap", "amapa"),
            Map.entry("am", "amazonas"),
            Map.entry("ba", "bahia"),
            Map.entry("ce", "ceara"),
            Map.entry("df", "distrito federal"),
            Map.entry("es", "espirito santo"),
            Map.entry("go", "goias"),
            Map.entry("ma", "maranhao"),
            Map.entry("mt", "mato grosso"),
            Map.entry("ms", "mato grosso do sul"),
            Map.entry("mg", "minas gerais"),
            Map.entry("pa", "para"),
            Map.entry("pb", "paraiba"),
            Map.entry("pr", "parana"),
            Map.entry("pe", "pernambuco"),
            Map.entry("pi", "piaui"),
            Map.entry("rj", "rio de janeiro"),
            Map.entry("rn", "rio grande do norte"),
            Map.entry("rs", "rio grande do sul"),
            Map.entry("ro", "rondonia"),
            Map.entry("rr", "roraima"),
            Map.entry("sc", "santa catarina"),
            Map.entry("sp", "sao paulo"),
            Map.entry("se", "sergipe"),
            Map.entry("to", "tocantins"));

    private NewsFeedRanker() {}

    static List<NewsItem> select(List<NewsItem> items, NewsWindow window, List<String> signals, OffsetDateTime now) {
        OffsetDateTime cutoff = now.minus(window.duration());
        return items.stream()
                .filter(item -> item.getTitulo() != null && !item.getTitulo().isBlank())
                .filter(item -> item.getPublicadoEm() != null && !item.getPublicadoEm().isBefore(cutoff))
                .sorted(Comparator.comparingInt((NewsItem item) -> score(item, signals, now)).reversed()
                        .thenComparing(NewsItem::getPublicadoEm, Comparator.reverseOrder()))
                .limit(window.limit())
                .toList();
    }

    private static int score(NewsItem item, List<String> signals, OffsetDateTime now) {
        long minutes = Math.max(0, Duration.between(item.getPublicadoEm(), now).toMinutes());
        int recency = (int) Math.max(0, 20_000 - minutes);
        return mentions(item, signals) ? recency + CROP_BOOST_MINUTES : recency;
    }

    static boolean mentions(NewsItem item, List<String> signals) {
        String text = normalize(item.getTitulo() + " " + item.getResumo());
        String padded = " " + text + " ";
        for (String signal : signals) {
            String needle = normalize(signal);
            if (needle.length() >= 3 && text.contains(needle)) {
                return true;
            }
            if (needle.length() == 2 && padded.contains(" " + needle + " ")) {
                return true;
            }
            String estado = ESTADOS.get(needle);
            if (estado != null && text.contains(estado)) {
                return true;
            }
        }
        return false;
    }

    static String normalize(String value) {
        if (value == null || value.isBlank()) {
            return "";
        }
        String decomposed = Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return decomposed.toLowerCase(Locale.ROOT);
    }
}
