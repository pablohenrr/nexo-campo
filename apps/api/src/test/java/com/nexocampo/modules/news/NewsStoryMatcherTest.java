package com.nexocampo.modules.news;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class NewsStoryMatcherTest {

    private final OffsetDateTime now = OffsetDateTime.parse("2026-11-27T18:00:00-03:00");

    @Test
    void matchesTheSameStoryToldByTwoOutlets() {
        assertTrue(same(
                "Oficina em Alagoas capacita agricultores de arroz na produção de bioinsumos",
                "Oficina em Alagoas capacita agricultores de arroz na produção de bioinsumos"));
        assertTrue(same(
                "Conab recebe delegação chinesa para discutir agricultura digital em Brasília",
                "Delegação chinesa de tecnologia agrícola se reúne em Brasília para discutir projetos de digitalização da agricultura familiar"));
        assertTrue(same(
                "André de Paula é homenageado em prêmio do setor canavieiro na Paraíba",
                "Ministro André de Paula é homenageado na 3ª edição do Prêmio Canasplan, na Paraíba"));
        assertTrue(same(
                "Etanol avança 2,78% nos postos em novembro; diesel e gasolina recuam, aponta IPTL",
                "Etanol sobe em novembro, enquanto gasolina e diesel recuam, aponta IPTL"));
        assertTrue(same(
                "Angus rebate declarações de Macron sobre carne brasileira",
                "Associação Brasileira de Angus repudia declarações de Macron sobre carne do Brasil"));
    }

    @Test
    void leavesDifferentStoriesApart() {
        assertFalse(same(
                "Boi gordo: negócios ficam travados, mas preços seguem firmes no Brasil",
                "Boi gordo: São Paulo registra alta para boi China, vaca e novilha"));
        assertFalse(same(
                "Chuva forte em MS, MT e GO e até 37 °C no Araguaia no fim de semana",
                "Temporais no PR e em SC e chuva de até 97 mm no litoral no fim de semana"));
        assertFalse(same(
                "Soja sobe quase 1,8% em Chicago após feriado",
                now,
                "Soja sobe forte em Chicago nesta sexta",
                now.minusDays(5)));
    }

    @Test
    void keepsTheNewestCopyAsTheOneOnTheTable() {
        List<NewsItem> items = List.of(
                item("Canal Rural", "Oficina em Alagoas capacita agricultores de arroz na produção de bioinsumos", now),
                item("Conab", "Oficina em Alagoas capacita agricultores de arroz na produção de bioinsumos", now.minusHours(2)),
                item("Agrolink", "Café fecha em alta nas bolsas de Nova York e Londres nesta sexta-feira", now.minusHours(1)));

        int[] principal = NewsStoryMatcher.principalOf(items);

        assertEquals(0, principal[0]);
        assertEquals(0, principal[1]);
        assertEquals(2, principal[2]);
    }

    private boolean same(String left, String right) {
        return same(left, now, right, now.minusHours(3));
    }

    private boolean same(String left, OffsetDateTime leftAt, String right, OffsetDateTime rightAt) {
        return NewsStoryMatcher.sameStory(left, leftAt, right, rightAt);
    }

    private static NewsItem item(String veiculo, String titulo, OffsetDateTime publicadoEm) {
        return NewsItem.criar("https://www.canalrural.com.br/" + titulo, titulo, titulo, titulo, veiculo, NewsMedium.TEXTO, publicadoEm);
    }
}
