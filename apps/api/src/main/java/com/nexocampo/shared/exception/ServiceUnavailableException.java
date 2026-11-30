package com.nexocampo.shared.exception;

/**
 * Um serviço externo (por exemplo, um modelo) está fora do ar. Vira 503 com a mensagem, para a interface
 * pedir uma nova tentativa em vez de mostrar erro interno.
 */
public class ServiceUnavailableException extends RuntimeException {

    public ServiceUnavailableException(String message) {
        super(message);
    }

    public ServiceUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
