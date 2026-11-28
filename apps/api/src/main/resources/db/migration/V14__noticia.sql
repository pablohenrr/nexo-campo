CREATE TABLE noticia (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    url VARCHAR(500) NOT NULL,
    titulo VARCHAR(300) NOT NULL,
    resumo_feed VARCHAR(500),
    resumo VARCHAR(280) NOT NULL,
    veiculo VARCHAR(80) NOT NULL,
    meio VARCHAR(10) NOT NULL,
    publicado_em TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uk_noticia_url UNIQUE (url),
    CONSTRAINT ck_noticia_meio CHECK (meio IN ('TEXTO', 'AUDIO', 'VIDEO'))
);

CREATE INDEX idx_noticia_publicado_em ON noticia (publicado_em DESC);
