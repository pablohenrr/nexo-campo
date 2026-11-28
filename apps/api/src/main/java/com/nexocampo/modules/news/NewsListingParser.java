package com.nexocampo.modules.news;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Página de listagem allowlisted. Lê título, frase e data do card. Não abre a matéria. */
final class NewsListingParser {

    private static final int MAX_ITEMS = 40;

    private static final Pattern MAPA = Pattern.compile(
            "<h2 class=\"titulo\">\\s*<a href=\"(https://www\\.gov\\.br/agricultura/pt-br/assuntos/noticias/\\d{4}/[^\"]+)\">([^<]+)</a>"
                    + "[\\s\\S]*?<span class=\"data\">\\s*(\\d{2}/\\d{2}/\\d{4})\\s*</span>\\s*<span>\\s*-\\s*</span>\\s*([^<]+)",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern CONAB = Pattern.compile(
            "<article class=\"tileItem[^\"]*\">[\\s\\S]*?<a class=\"summary url\" href=\"(https://www\\.gov\\.br/conab/pt-br/assuntos/noticias/[^\"]+)\"[^>]*>([^<]+)</a>"
                    + "[\\s\\S]*?<span class=\"description\">([^<]*)</span>[\\s\\S]*?<i class=\"icon-day\"></i>\\s*(\\d{2}/\\d{2}/\\d{4})"
                    + "\\s*</span>\\s*<span class=\"summary-view-icon\">\\s*<i class=\"icon-hour\"></i>\\s*(\\d{1,2}h\\d{2})",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern EMBRAPA = Pattern.compile(
            "<div class=\"titulo\">\\s*<a href=\"(https://www\\.embrapa\\.br/busca-de-noticias/-/noticia/\\d+/[^\"?#]+)[^\"]*\">\\s*([^<]+?)\\s*</a>"
                    + "[\\s\\S]*?<div class=\"detalhes\">\\s*<p>\\s*([\\s\\S]*?)\\s*</p>[\\s\\S]*?<span class=\"situacao\">(\\d{2}/\\d{2}/\\d{2})</span>",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern CNA_DESTAQUE = Pattern.compile(
            "<a href=\"(https://cnabrasil\\.org\\.br/noticias/[a-z0-9-]+)\">\\s*<h4[^>]*>\\s*([^<]+?)\\s*</h4>"
                    + "[\\s\\S]*?<p class=\"text-grey-950[^\"]*\">\\s*(\\d{1,2} [A-Za-z]{3})\\s*</p>",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern CNA_LISTA = Pattern.compile(
            "<a class=\"card-infos\\s*\"\\s+href=\"(https://cnabrasil\\.org\\.br/noticias/[a-z0-9-]+)\"[\\s\\S]*?<h4[^>]*>\\s*([^<]+?)\\s*</h4>"
                    + "[\\s\\S]*?<span class=\"card-infos__date[^\"]*\">\\s*(\\d{1,2} [A-Za-z]{3}(?: \\d{4})?)\\s*</span>",
            Pattern.CASE_INSENSITIVE);

    private NewsListingParser() {}

    static List<ParsedNews> parse(String html, NewsSource source, OffsetDateTime now) {
        if (html == null || html.isBlank() || source == null || now == null) {
            return List.of();
        }
        List<ParsedNews> items = new ArrayList<>();
        switch (source.id()) {
            case "mapa" -> each(MAPA, html, items, match -> item(match, source, now, match.group(3), match.group(4)));
            case "conab" -> each(CONAB, html, items, match -> item(match, source, now, match.group(4) + " " + match.group(5), match.group(3)));
            case "embrapa" -> each(EMBRAPA, html, items, match -> item(match, source, now, match.group(4), match.group(3)));
            case "cna" -> {
                each(CNA_DESTAQUE, html, items, match -> item(match, source, now, match.group(3), ""));
                each(CNA_LISTA, html, items, match -> item(match, source, now, match.group(3), ""));
            }
            default -> {
                return List.of();
            }
        }
        return List.copyOf(items);
    }

    private static void each(Pattern pattern, String html, List<ParsedNews> items, Function<Matcher, ParsedNews> reader) {
        Matcher matcher = pattern.matcher(html);
        while (matcher.find() && items.size() < MAX_ITEMS) {
            ParsedNews item = reader.apply(matcher);
            if (item != null && items.stream().noneMatch(existing -> existing.url().equals(item.url()))) {
                items.add(item);
            }
        }
    }

    private static ParsedNews item(Matcher matcher, NewsSource source, OffsetDateTime now, String quando, String resumo) {
        String url = NewsFeedAddress.canonical(matcher.group(1));
        if (!NewsFeedAddress.allowed(url, source.host()) || !NewsFeedAddress.article(url)) {
            return null;
        }
        String titulo = NewsBrief.plain(matcher.group(2), 300);
        if (titulo.isBlank()) {
            return null;
        }
        OffsetDateTime publicadoEm = NewsFeedParser.parseDate(quando, now);
        if (publicadoEm == null) {
            return null;
        }
        return new ParsedNews(url, titulo, NewsBrief.plain(resumo, 500), publicadoEm);
    }
}
