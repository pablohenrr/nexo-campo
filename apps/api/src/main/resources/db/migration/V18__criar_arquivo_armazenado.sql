-- Conteúdo das evidências quando app.storage.type=database (disco efêmero na hospedagem gratuita).
CREATE TABLE arquivo_armazenado (
    chave VARCHAR(80) PRIMARY KEY,
    tipo_conteudo VARCHAR(100) NOT NULL,
    conteudo BYTEA NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
