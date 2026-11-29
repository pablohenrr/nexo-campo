package com.nexocampo.modules.diagnosis;

import com.nexocampo.shared.exception.ServiceUnavailableException;

/** O modelo de doenças não respondeu ou respondeu algo que não dá para usar. */
public class DiseaseModelException extends ServiceUnavailableException {

    public DiseaseModelException(String message) {
        super(message);
    }

    public DiseaseModelException(String message, Throwable cause) {
        super(message, cause);
    }
}
