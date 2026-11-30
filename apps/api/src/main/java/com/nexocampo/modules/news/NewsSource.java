package com.nexocampo.modules.news;

import java.net.URI;
import java.util.List;

public record NewsSource(String id, String veiculo, NewsMedium meio, String feedUrl, NewsFeedKind kind) {

    /**
     * O canal do YouTube é o Canal Rural brasileiro. O outro canal público com o mesmo nome
     * publica em espanhol, então o id fica fixo no feed em português.
     */
    public static final List<NewsSource> FONTES = List.of(
            new NewsSource("canal-rural", "Canal Rural", NewsMedium.TEXTO, "https://www.canalrural.com.br/feed/", NewsFeedKind.RSS),
            new NewsSource("agrolink", "Agrolink", NewsMedium.TEXTO, "https://www.agrolink.com.br/rss/noticias.rss", NewsFeedKind.RSS),
            new NewsSource(
                    "noticias-agricolas",
                    "Notícias Agrícolas",
                    NewsMedium.TEXTO,
                    "https://www.noticiasagricolas.com.br/noticias.rss",
                    NewsFeedKind.RSS),
            new NewsSource(
                    "youtube",
                    "YouTube",
                    NewsMedium.VIDEO,
                    "https://www.youtube.com/feeds/videos.xml?channel_id=UCcmbSgSpK0dQhw3IBaBGo-g",
                    NewsFeedKind.RSS),
            new NewsSource("embrapa", "Embrapa", NewsMedium.TEXTO, "https://www.embrapa.br/busca-de-noticias", NewsFeedKind.LISTA),
            new NewsSource("mapa", "Mapa", NewsMedium.TEXTO, "https://www.gov.br/agricultura/pt-br/assuntos/noticias", NewsFeedKind.LISTA),
            new NewsSource("conab", "Conab", NewsMedium.TEXTO, "https://www.gov.br/conab/pt-br/assuntos/noticias", NewsFeedKind.LISTA),
            new NewsSource("cna", "CNA", NewsMedium.TEXTO, "https://cnabrasil.org.br/cna/noticias", NewsFeedKind.LISTA));

    public String host() {
        return URI.create(feedUrl).getHost();
    }
}
