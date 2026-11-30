package com.nexocampo.modules.evidence;

import java.io.IOException;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Guarda os arquivos no próprio Postgres. Usado onde o disco do servidor é efêmero
 * (hospedagem gratuita), para que fotos e áudios sobrevivam a reinícios e deploys.
 */
@Service
@ConditionalOnProperty(name = "app.storage.type", havingValue = "database")
public class DatabaseFileStorage implements FileStorage {

    private final JdbcTemplate jdbcTemplate;

    public DatabaseFileStorage(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public String save(MultipartFile file, String contentType) throws IOException {
        String key = UUID.randomUUID().toString();
        jdbcTemplate.update(
                "INSERT INTO arquivo_armazenado (chave, tipo_conteudo, conteudo) VALUES (?, ?, ?)",
                key, contentType, file.getBytes());
        return key;
    }

    @Override
    public byte[] read(String storageKey) throws IOException {
        try {
            return jdbcTemplate.queryForObject(
                    "SELECT conteudo FROM arquivo_armazenado WHERE chave = ?", byte[].class, storageKey);
        } catch (EmptyResultDataAccessException exception) {
            throw new IOException("Arquivo não encontrado", exception);
        }
    }

    @Override
    public void delete(String storageKey) {
        jdbcTemplate.update("DELETE FROM arquivo_armazenado WHERE chave = ?", storageKey);
    }
}
