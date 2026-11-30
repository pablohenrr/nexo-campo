package com.nexocampo.modules.news;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class NewsFeedRankerTest {

    private final OffsetDateTime now = OffsetDateTime.parse("2026-11-27T12:00:00Z");

    @Test
    void cropMentionRisesWithoutDroppingTheRest() {
        NewsItem recente = item("Geral", "Mercado abre estável", now.minusHours(1));
        NewsItem soja = item("Soja", "Colheita de soja avança", now.minusHours(2));
        NewsItem antiga = item("Velha", "Notícia antiga", now.minusDays(8));

        List<NewsItem> selecionadas = NewsFeedRanker.select(List.of(recente, soja, antiga), NewsWindow.H24, List.of("soja"), now);

        assertEquals(2, selecionadas.size());
        assertEquals("Soja", selecionadas.get(0).getTitulo());
        assertEquals("Geral", selecionadas.get(1).getTitulo());
    }

    @Test
    void weekWindowKeepsTheWholeWeekAndDropsTheEighthDay() {
        List<NewsItem> muitas = new java.util.ArrayList<>();
        for (int i = 0; i < 50; i++) {
            muitas.add(item("Item " + i, "texto", now.minusHours(i)));
        }
        muitas.add(item("Limite", "texto", now.minusDays(7)));
        muitas.add(item("Fora", "texto", now.minusDays(7).minusMinutes(1)));

        List<NewsItem> selecionadas = NewsFeedRanker.select(muitas, NewsWindow.D7, List.of(), now);

        assertEquals(51, selecionadas.size());
        assertTrue(selecionadas.stream().anyMatch(item -> "Limite".equals(item.getTitulo())));
        assertTrue(selecionadas.stream().noneMatch(item -> "Fora".equals(item.getTitulo())));
    }

    @Test
    void dayWindowDropsAnythingOlderThanTwentyFourHours() {
        NewsItem dentro = item("Hoje", "texto", now.minusHours(23));
        NewsItem fora = item("Ontem", "texto", now.minusHours(25));

        List<NewsItem> selecionadas = NewsFeedRanker.select(List.of(dentro, fora), NewsWindow.H24, List.of(), now);

        assertEquals(List.of("Hoje"), selecionadas.stream().map(NewsItem::getTitulo).toList());
    }

    private static NewsItem item(String titulo, String resumo, OffsetDateTime publicadoEm) {
        return NewsItem.criar("https://www.canalrural.com.br/" + titulo, titulo, resumo, resumo, "Canal Rural", NewsMedium.TEXTO, publicadoEm);
    }
}
