package com.nexocampo.modules.news;

import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Sem rede. A frase do card fica com o resumo que o próprio feed publicou. */
@Component
@ConditionalOnProperty(prefix = "app.ai", name = "provider", havingValue = "stub", matchIfMissing = true)
public class StubNewsEditor implements NewsEditor {

    @Override
    public List<String> resumir(List<NewsDraft> itens) {
        return itens.stream().map(item -> "").toList();
    }
}
