package com.nexocampo.modules.news;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class NewsFeedAddressTest {

    @Test
    void acceptsHttpsOnTheSourceHost() {
        assertTrue(NewsFeedAddress.allowed("https://www.canalrural.com.br/feed/", "www.canalrural.com.br"));
        assertTrue(NewsFeedAddress.allowed("https://canalrural.com.br/soja", "www.canalrural.com.br"));
    }

    @Test
    void dropsTrackingButKeepsTheVideoId() {
        assertEquals(
                "https://www.youtube.com/watch?v=abc",
                NewsFeedAddress.canonical("https://www.youtube.com/watch?v=abc&utm_source=rss"));
        assertEquals(
                "https://www.embrapa.br/busca-de-noticias/-/noticia/1/soja",
                NewsFeedAddress.canonical("https://www.embrapa.br/busca-de-noticias/-/noticia/1/soja?p_auth=abc#topo"));
        assertFalse(NewsFeedAddress.article("https://www.gov.br/agricultura/foto.png/view"));
    }

    @Test
    void rejectsOtherSchemesHostsAndUserInfo() {
        assertFalse(NewsFeedAddress.allowed("http://www.canalrural.com.br/feed/", "www.canalrural.com.br"));
        assertFalse(NewsFeedAddress.allowed("https://evil.example/feed", "www.canalrural.com.br"));
        assertFalse(NewsFeedAddress.allowed("https://user:pw@www.canalrural.com.br/feed/", "www.canalrural.com.br"));
    }
}
