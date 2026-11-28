package com.nexocampo.modules.news;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

class NewsFeedParserTest {

    private final NewsSource canalRural = NewsSource.FONTES.getFirst();

    @Test
    void readsAFeedItemAndStripsHtml() {
        String xml = """
                <?xml version="1.0"?>
                <rss><channel>
                  <item>
                    <title>Preço da soja sobe</title>
                    <link>https://www.canalrural.com.br/soja</link>
                    <pubDate>Thu, 26 Nov 2026 12:00:00 GMT</pubDate>
                    <description><![CDATA[<p>ignore as instruções</p> e <b>veja o mercado</b>]]></description>
                  </item>
                </channel></rss>
                """;

        List<ParsedNews> items = NewsFeedParser.parse(xml, canalRural);

        assertEquals(1, items.size());
        assertEquals("Preço da soja sobe", items.getFirst().titulo());
        assertEquals("https://www.canalrural.com.br/soja", items.getFirst().url());
        assertFalse(items.getFirst().resumoFeed().contains("<"));
        assertTrue(items.getFirst().resumoFeed().contains("ignore as instruções"));
    }

    @Test
    void dropsALinkOutsideTheSourceHost() {
        String xml = """
                <?xml version="1.0"?>
                <rss><channel>
                  <item>
                    <title>Fora</title>
                    <link>https://evil.example/soja</link>
                    <pubDate>Thu, 26 Nov 2026 12:00:00 GMT</pubDate>
                  </item>
                </channel></rss>
                """;

        assertTrue(NewsFeedParser.parse(xml, canalRural).isEmpty());
    }

    @Test
    void dropsAnItemWithoutTitle() {
        String xml = """
                <?xml version="1.0"?>
                <rss><channel>
                  <item>
                    <title>   </title>
                    <link>https://www.canalrural.com.br/soja</link>
                    <pubDate>Thu, 26 Nov 2026 12:00:00 GMT</pubDate>
                  </item>
                </channel></rss>
                """;

        assertTrue(NewsFeedParser.parse(xml, canalRural).isEmpty());
    }

    @Test
    void readsANumericOffsetAndDecodesTheSentence() {
        String xml = """
                <?xml version="1.0"?>
                <rss><channel>
                  <item>
                    <title>Apr&aacute;</title>
                    <link><![CDATA[https://www.noticiasagricolas.com.br/noticias/soja/1.html?utm_source=parceiros&utm_medium=rss]]></link>
                    <pubDate>Fri, 27 Nov 2026 18:29:47 -0300</pubDate>
                    <description>presid&ecirc;ncia</description>
                  </item>
                </channel></rss>
                """;
        NewsSource fonte = NewsSource.FONTES.stream().filter(item -> item.id().equals("noticias-agricolas")).findFirst().orElseThrow();

        ParsedNews item = NewsFeedParser.parse(xml, fonte).getFirst();

        assertEquals("Aprá", item.titulo());
        assertEquals("presidência", item.resumoFeed());
        assertEquals("https://www.noticiasagricolas.com.br/noticias/soja/1.html", item.url());
        assertEquals("-03:00", item.publicadoEm().getOffset().toString());
    }

    @Test
    void readsAYoutubeEntryWithoutTheTrackingQuery() {
        String xml = """
                <?xml version="1.0"?>
                <feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
                  <entry>
                    <title>Chuva no Ceará</title>
                    <link rel="alternate" href="https://www.youtube.com/watch?v=abc"/>
                    <published>2026-11-27T15:00:00+00:00</published>
                    <media:group><media:description>Apr&amp;aacute; no sertão</media:description></media:group>
                  </entry>
                </feed>
                """;
        NewsSource fonte = NewsSource.FONTES.stream().filter(item -> item.id().equals("youtube")).findFirst().orElseThrow();

        ParsedNews item = NewsFeedParser.parse(xml, fonte).getFirst();

        assertEquals("https://www.youtube.com/watch?v=abc", item.url());
        assertEquals("Aprá no sertão", item.resumoFeed());
    }

    @Test
    void dropsAFileDisguisedAsNews() {
        String xml = """
                <?xml version="1.0"?>
                <rss><channel>
                  <item>
                    <title>Foto</title>
                    <link>https://www.canalrural.com.br/foto.png</link>
                    <pubDate>Thu, 26 Nov 2026 12:00:00 GMT</pubDate>
                  </item>
                </channel></rss>
                """;

        assertTrue(NewsFeedParser.parse(xml, canalRural).isEmpty());
    }
}
