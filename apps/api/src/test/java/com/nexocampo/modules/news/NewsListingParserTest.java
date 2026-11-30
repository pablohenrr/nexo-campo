package com.nexocampo.modules.news;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.OffsetDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class NewsListingParserTest {

    private final OffsetDateTime now = OffsetDateTime.parse("2026-11-27T21:00:00-03:00");

    @Test
    void readsMapaConabEmbrapaAndCnaCards() {
        assertEquals("Mapa e Indea fiscalizam", titulo("mapa", """
                <h2 class="titulo">
                  <a href="https://www.gov.br/agricultura/pt-br/assuntos/noticias/2026/mapa-e-indea">Mapa e Indea fiscalizam</a>
                </h2>
                <span class="data">27/11/2026</span><span> - </span>Operação no Xingu
                <a href="https://www.gov.br/pt-br/outra">Fora</a>
                """));
        assertEquals("Boletim da Conab", titulo("conab", """
                <article class="tileItem visualIEFloatFix">
                  <a class="summary url" href="https://www.gov.br/conab/pt-br/assuntos/noticias/boletim">Boletim da Conab</a>
                  <span class="description">Plantio concluído em Mato Grosso</span>
                  <i class="icon-day"></i>27/11/2026</span>
                  <span class="summary-view-icon"><i class="icon-hour"></i>18h55</span>
                </article>
                <a href="https://www.gov.br/conab/pt-br/acesso-a-informacao/manual.pdf/view">PDF</a>
                """));
        assertEquals("Embrapa e MCTI", titulo("embrapa", """
                <div class="titulo">
                  <a href="https://www.embrapa.br/busca-de-noticias/-/noticia/150641303/acordo?p_auth=abc#topo">Embrapa e MCTI</a>
                </div>
                <div class="detalhes"><p>Acordo de inovação</p><span class="situacao">27/11/26</span></div>
                """));
        List<ParsedNews> cna = NewsListingParser.parse("""
                <a href="https://cnabrasil.org.br/noticias/cna-discute-cenario"><h4>CNA discute cenário</h4>
                <p class="text-grey-950 text-dynamic-rem-1-2">26 NOV</p></a>
                <a class="card-infos " href="https://cnabrasil.org.br/noticias/comissao-de-leite">
                  <h4>Comissão de leite</h4>
                  <span class="card-infos__date text-grey-200">25 NOV 2026</span>
                </a>
                """, fonte("cna"), now);
        assertEquals(List.of("CNA discute cenário", "Comissão de leite"), cna.stream().map(ParsedNews::titulo).toList());
        assertEquals("https://www.embrapa.br/busca-de-noticias/-/noticia/150641303/acordo", embrapaUrl());
    }

    private String embrapaUrl() {
        return NewsListingParser.parse("""
                <div class="titulo">
                  <a href="https://www.embrapa.br/busca-de-noticias/-/noticia/150641303/acordo?p_auth=abc#topo">Embrapa e MCTI</a>
                </div>
                <div class="detalhes"><p>Acordo</p><span class="situacao">27/11/26</span></div>
                """, fonte("embrapa"), now).getFirst().url();
    }

    private String titulo(String id, String html) {
        List<ParsedNews> items = NewsListingParser.parse(html, fonte(id), now);
        assertTrue(items.size() == 1, id + " -> " + items.size());
        return items.getFirst().titulo();
    }

    private static NewsSource fonte(String id) {
        return NewsSource.FONTES.stream().filter(item -> item.id().equals(id)).findFirst().orElseThrow();
    }
}
