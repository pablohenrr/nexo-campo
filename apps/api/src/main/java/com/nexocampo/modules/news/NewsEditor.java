package com.nexocampo.modules.news;

import java.util.List;

/** O editor escreve a frase curta. O texto do feed chega só como dado. */
public interface NewsEditor {

    List<String> resumir(List<NewsDraft> itens);
}
