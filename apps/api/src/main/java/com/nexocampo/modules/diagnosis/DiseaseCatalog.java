package com.nexocampo.modules.diagnosis;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * Plantas e doenças que o modelo sabe reconhecer. Fica em {@code diagnostico/catalogo-doencas.json} para
 * acompanhar o modelo sem mexer em código.
 */
@Component
public class DiseaseCatalog {

    static final String HEALTHY = "saudavel";
    private static final String RESOURCE = "diagnostico/catalogo-doencas.json";

    private final List<Crop> crops;

    @Autowired
    public DiseaseCatalog(ObjectMapper objectMapper) {
        try (InputStream input = new ClassPathResource(RESOURCE).getInputStream()) {
            this.crops = List.copyOf(objectMapper.readValue(input, CatalogFile.class).culturas());
        } catch (IOException exception) {
            throw new UncheckedIOException("Catálogo de doenças ausente ou inválido: " + RESOURCE, exception);
        }
    }

    DiseaseCatalog(List<Crop> crops) {
        this.crops = List.copyOf(crops);
    }

    public List<Crop> crops() {
        return crops;
    }

    public Optional<Crop> findCrop(String id) {
        if (id == null || id.isBlank()) {
            return Optional.empty();
        }
        return crops.stream().filter(crop -> crop.id().equalsIgnoreCase(id.strip())).findFirst();
    }

    /** Reconhece a cultura pelo texto livre do talhão: "Soja safra 25/26" vira soja. */
    public Optional<Crop> matchCrop(String text) {
        if (text == null || text.isBlank()) {
            return Optional.empty();
        }
        String normalized = normalize(text);
        return crops.stream()
                .filter(crop -> crop.termos().stream().anyMatch(term -> normalized.contains(normalize(term))))
                .findFirst();
    }

    public Optional<Disease> findDisease(String cropId, String diseaseId) {
        if (diseaseId == null) {
            return Optional.empty();
        }
        return findCrop(cropId).flatMap(crop -> crop.doencas().stream()
                .filter(disease -> disease.id().equalsIgnoreCase(diseaseId.strip()))
                .findFirst());
    }

    private static String normalize(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }

    public record Crop(String id, String nome, List<String> termos, List<Disease> doencas) {
        public Crop {
            termos = termos == null ? List.of() : List.copyOf(termos);
            doencas = doencas == null ? List.of() : List.copyOf(doencas);
        }
    }

    public record Disease(String id, String nome) {}

    record CatalogFile(int versao, List<Crop> culturas) {}
}
