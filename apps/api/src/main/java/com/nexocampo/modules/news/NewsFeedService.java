package com.nexocampo.modules.news;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NewsFeedService {

    private final NewsItemRepository noticias;

    public NewsFeedService(NewsItemRepository noticias) {
        this.noticias = noticias;
    }

    /** Mesa nacional. A hora decide a ordem; fazenda, cidade e talhão ficam de fora. */
    @Transactional(readOnly = true)
    public NewsDtos.Resposta list(String janela) {
        NewsWindow window = NewsWindow.fromQuery(janela);
        OffsetDateTime now = OffsetDateTime.now();
        List<NewsItem> candidatas =
                noticias.findByPublicadoEmGreaterThanEqualOrderByPublicadoEmDesc(now.minus(window.duration()));
        List<NewsItem> selecionadas = NewsFeedRanker.select(candidatas, window, List.of(), now);
        List<String> veiculos = NewsSource.FONTES.stream().map(NewsSource::veiculo).distinct().toList();
        return new NewsDtos.Resposta(window.query(), veiculos, itens(selecionadas));
    }

    private static List<NewsDtos.Item> itens(List<NewsItem> selecionadas) {
        int[] principal = NewsStoryMatcher.principalOf(selecionadas);
        List<NewsDtos.Item> itens = new ArrayList<>();
        for (int i = 0; i < selecionadas.size(); i++) {
            NewsItem noticia = selecionadas.get(i);
            int lead = principal[i];
            List<String> outras = new ArrayList<>();
            for (int j = 0; j < selecionadas.size(); j++) {
                if (principal[j] != lead) {
                    continue;
                }
                String nome = selecionadas.get(j).getVeiculo();
                if (!nome.equals(noticia.getVeiculo()) && !outras.contains(nome)) {
                    outras.add(nome);
                }
            }
            itens.add(item(noticia, selecionadas.get(lead).getId(), outras));
        }
        return itens;
    }

    private static NewsDtos.Item item(NewsItem noticia, UUID grupo, List<String> outras) {
        return new NewsDtos.Item(
                noticia.getId(),
                NewsBrief.plain(noticia.getResumo(), NewsBrief.MAX),
                noticia.getVeiculo(),
                noticia.getMeio().name(),
                noticia.getPublicadoEm(),
                noticia.getUrl(),
                grupo,
                outras);
    }
}
