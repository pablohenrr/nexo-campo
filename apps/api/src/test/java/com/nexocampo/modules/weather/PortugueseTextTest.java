package com.nexocampo.modules.weather;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class PortugueseTextTest {

    @Test
    void restoresPortugueseThatWasReadAsLatin1() {
        assertThat(PortugueseText.repair(asLatin1("áreas de risco."))).isEqualTo("áreas de risco.");
        assertThat(PortugueseText.repair(asLatin1("elétrica"))).isEqualTo("elétrica");
        assertThat(PortugueseText.repair(asLatin1("até 50 mm/dia"))).isEqualTo("até 50 mm/dia");
    }

    @Test
    void leavesTextThatIsAlreadyPortuguese() {
        assertThat(PortugueseText.repair("áreas de risco.")).isEqualTo("áreas de risco.");
        assertThat(PortugueseText.repair("Chuva entre 20 e 30 mm/h.")).isEqualTo("Chuva entre 20 e 30 mm/h.");
        assertThat(PortugueseText.repair(null)).isNull();
    }

    private static String asLatin1(String value) {
        return new String(value.getBytes(StandardCharsets.UTF_8), StandardCharsets.ISO_8859_1);
    }
}
