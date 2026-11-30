-- Leitura do modelo de doenças sobre a foto de um talhão. É hipótese, não diagnóstico confirmado.
CREATE TABLE diagnostico (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    talhao_id UUID NOT NULL REFERENCES talhao(id) ON DELETE CASCADE,
    evidencia_id UUID NOT NULL REFERENCES evidencia(id) ON DELETE CASCADE,
    responsavel_id UUID NOT NULL REFERENCES usuario(id),
    cultura VARCHAR(60),
    doenca VARCHAR(80),
    resultado VARCHAR(30) NOT NULL,
    confianca NUMERIC(4, 3) CHECK (confianca BETWEEN 0 AND 1),
    modelo VARCHAR(80) NOT NULL,
    simulado BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_diagnostico_talhao ON diagnostico (talhao_id, criado_em DESC);
CREATE INDEX idx_diagnostico_evidencia ON diagnostico (evidencia_id);
