package com.nexocampo.modules.news;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NewsIngestService {

    private final NewsItemRepository noticias;

    public NewsIngestService(NewsItemRepository noticias) {
        this.noticias = noticias;
    }

    @Transactional
    public int ingest(NewsSource source, String xml, NewsEditor editor) {
        List<ParsedNews> novas = NewsFeedParser.parse(xml, source).stream()
                .filter(item -> !noticias.existsByUrl(item.url()))
                .toList();
        if (novas.isEmpty()) {
            return 0;
        }
        List<String> frases = editor.resumir(novas.stream().map(ParsedNews::draft).toList());
        int salvas = 0;
        for (int i = 0; i < novas.size(); i++) {
            ParsedNews item = novas.get(i);
            String gerado = i < frases.size() ? frases.get(i) : "";
            String resumo = NewsBrief.escolher(gerado, item.titulo(), item.resumoFeed());
            if (resumo.isBlank()) {
                continue;
            }
            try {
                noticias.save(NewsItem.criar(
                        item.url(), item.titulo(), item.resumoFeed(), resumo, source.veiculo(), source.meio(), item.publicadoEm()));
                salvas++;
            } catch (DataIntegrityViolationException ex) {
                // outra execução gravou a mesma url
            }
        }
        return salvas;
    }

    @Transactional
    public long purge(OffsetDateTime now) {
        return noticias.deleteByPublicadoEmBefore(now.minus(java.time.Duration.ofDays(8)));
    }
}
