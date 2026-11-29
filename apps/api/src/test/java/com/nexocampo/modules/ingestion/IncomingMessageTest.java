package com.nexocampo.modules.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class IncomingMessageTest {

    @Test
    void sendKeyFromTheAppIsScopedToTheSender() {
        UUID key = UUID.randomUUID();
        UUID ana = UUID.randomUUID();
        UUID bruno = UUID.randomUUID();

        IncomingMessage fromAna = IncomingMessage.fromApp("plantei", null, ana, key);
        IncomingMessage fromBruno = IncomingMessage.fromApp("plantei", null, bruno, key);

        assertThat(fromAna.channel()).isEqualTo(MessageChannel.APP);
        assertThat(fromAna.externalId()).isEqualTo("app:" + ana + ":" + key);
        assertThat(fromAna.externalId()).isNotEqualTo(fromBruno.externalId());
        assertThat(fromAna.externalId().length()).isLessThanOrEqualTo(120);
    }

    @Test
    void messageWithoutKeyIsNeverTreatedAsDuplicate() {
        assertThat(IncomingMessage.fromApp("plantei", null, UUID.randomUUID(), null).externalId()).isNull();
        assertThat(IncomingMessage.fromApp("plantei", null).externalId()).isNull();
    }
}
