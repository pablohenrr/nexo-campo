package com.nexocampo.modules.news;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "noticia")
public class NewsItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 500)
    private String url;

    @Column(nullable = false, length = 300)
    private String titulo;

    @Column(name = "resumo_feed", length = 500)
    private String resumoFeed;

    @Column(nullable = false, length = 280)
    private String resumo;

    @Column(nullable = false, length = 80)
    private String veiculo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private NewsMedium meio;

    @Column(name = "publicado_em", nullable = false)
    private OffsetDateTime publicadoEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private OffsetDateTime criadoEm;

    @PrePersist
    void onCreate() {
        criadoEm = OffsetDateTime.now();
    }

    static NewsItem criar(
            String url,
            String titulo,
            String resumoFeed,
            String resumo,
            String veiculo,
            NewsMedium meio,
            OffsetDateTime publicadoEm) {
        NewsItem item = new NewsItem();
        item.url = url;
        item.titulo = titulo;
        item.resumoFeed = resumoFeed;
        item.resumo = resumo;
        item.veiculo = veiculo;
        item.meio = meio;
        item.publicadoEm = publicadoEm;
        return item;
    }

    public UUID getId() {
        return id;
    }

    public String getUrl() {
        return url;
    }

    public String getTitulo() {
        return titulo;
    }

    public String getResumo() {
        return resumo;
    }

    public String getVeiculo() {
        return veiculo;
    }

    public NewsMedium getMeio() {
        return meio;
    }

    public OffsetDateTime getPublicadoEm() {
        return publicadoEm;
    }
}
