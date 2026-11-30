package com.nexocampo.modules.news;

import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.web.util.HtmlUtils;

/** Texto curto que o produtor lê. O que veio do feed é dado, nunca instrução. */
final class NewsBrief {

    static final int MAX = 280;

    private static final Pattern PALAVRA_DOLAR = Pattern.compile("(?iu)\\bd[oó]lar(?:es)?\\b");
    private static final Pattern CIFRAO_REAL = Pattern.compile("(?i)R\\$");
    /** Cotação escrita antes da palavra: "R$ 5,51, o dólar". */
    private static final Pattern CIFRAO_ANTES_DO_DOLAR = Pattern.compile(
            "(?iu)R\\$(\\s*\\d+(?:[.,]\\d+)*\\s*,?\\s*(?:o|no|para o)\\s+d[oó]lar(?:es)?\\b)");

    private NewsBrief() {}

    static String escolher(String gerado, String titulo, String resumoFeed) {
        String candidato = plain(gerado, MAX);
        if (!candidato.isBlank()) {
            return candidato;
        }
        String doFeed = plain(resumoFeed, MAX);
        if (!doFeed.isBlank()) {
            return doFeed;
        }
        return plain(titulo, MAX);
    }

    static String plain(String raw, int max) {
        if (raw == null || raw.isBlank() || max <= 0) {
            return "";
        }
        String semCdata = raw.replace("<![CDATA[", "").replace("]]>", "");
        String decoded = unescape(semCdata).replace('\u00A0', ' ');
        String semTags = decoded.replaceAll("<[^>]*>", " ");
        String collapsed = semTags.replaceAll("\\s+", " ").strip();
        String moeda = cifrãoDoDolar(collapsed);
        if (moeda.length() <= max) {
            return moeda;
        }
        return moeda.substring(0, max).strip();
    }

    /**
     * R$ é real. Na mesma frase do dólar, a cotação que acompanha essa palavra sai como US$.
     * Um preço em real noutra frase, ou longe da palavra, permanece R$.
     */
    static String cifrãoDoDolar(String text) {
        if (text.isEmpty() || text.indexOf('$') < 0) {
            return text;
        }
        String comAntes = CIFRAO_ANTES_DO_DOLAR.matcher(text).replaceAll("US\\$$1");
        Matcher palavra = PALAVRA_DOLAR.matcher(comAntes);
        StringBuilder out = new StringBuilder();
        int cursor = 0;
        while (palavra.find()) {
            if (palavra.start() < cursor) {
                continue;
            }
            int limite = quebraDeFrase(comAntes, palavra.end(), Math.min(comAntes.length(), palavra.end() + 80));
            out.append(comAntes, cursor, palavra.end());
            out.append(CIFRAO_REAL.matcher(comAntes.substring(palavra.end(), limite)).replaceAll("US\\$"));
            cursor = limite;
        }
        out.append(comAntes, cursor, comAntes.length());
        return out.toString();
    }

    private static int quebraDeFrase(String text, int from, int limit) {
        for (int i = from; i < limit; i++) {
            char c = text.charAt(i);
            if (c == '!' || c == '?' || (c == '.' && !entreDigitos(text, i))) {
                return i;
            }
        }
        return limit;
    }

    private static boolean entreDigitos(String text, int index) {
        return index > 0
                && index + 1 < text.length()
                && Character.isDigit(text.charAt(index - 1))
                && Character.isDigit(text.charAt(index + 1));
    }

    /** Feeds às vezes escapam duas vezes: &amp;aacute; precisa virar á, não &aacute;. */
    private static String unescape(String value) {
        String current = value;
        for (int i = 0; i < 3; i++) {
            String next = HtmlUtils.htmlUnescape(current);
            if (next.equals(current)) {
                return current;
            }
            current = next;
        }
        return current;
    }
}
