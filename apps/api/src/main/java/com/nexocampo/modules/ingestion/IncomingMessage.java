package com.nexocampo.modules.ingestion;

/**
 * Mensagem de campo, independente do canal.
 *
 * @param externalId identificador da mensagem no canal de origem (ex.: id do WhatsApp), usado para
 *                   ignorar reenvios; {@code null} quando o canal não tem um
 */
public record IncomingMessage(MessageChannel channel, String externalId, String text, IncomingMedia media) {

    public static IncomingMessage fromApp(String text, IncomingMedia media) {
        return new IncomingMessage(MessageChannel.APP, null, text, media);
    }

    /**
     * Mensagem do app com chave de envio gerada no aparelho. Rascunhos feitos sem internet podem ser
     * reenviados; a chave faz o reenvio devolver o registro já criado. Ela vai prefixada pelo usuário,
     * para uma chave nunca alcançar a mensagem de outra conta.
     */
    public static IncomingMessage fromApp(String text, IncomingMedia media, java.util.UUID senderId, java.util.UUID sendKey) {
        String externalId = sendKey == null ? null : "app:" + senderId + ":" + sendKey;
        return new IncomingMessage(MessageChannel.APP, externalId, text, media);
    }

    public boolean hasText() {
        return text != null && !text.isBlank();
    }
}
