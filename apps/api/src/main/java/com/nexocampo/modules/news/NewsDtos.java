package com.nexocampo.modules.news;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class NewsDtos {

    private NewsDtos() {}

    public record Item(
            UUID id,
            String resumo,
            String veiculo,
            String meio,
            OffsetDateTime publicadoEm,
            String url,
            UUID grupo,
            List<String> outras) {}

    public record Resposta(String janela, List<String> veiculos, List<Item> itens) {}
}
