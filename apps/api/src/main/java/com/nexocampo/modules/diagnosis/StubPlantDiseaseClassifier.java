package com.nexocampo.modules.diagnosis;

import java.util.Arrays;
import java.util.List;

/**
 * Resultado simulado e estável para desenvolver sem o modelo. A mesma foto sempre gera a mesma resposta,
 * e a resposta sai marcada como simulada para a interface não apresentá-la como leitura real.
 */
public class StubPlantDiseaseClassifier implements PlantDiseaseClassifier {

    static final String MODEL = "simulado";

    private final DiseaseCatalog catalog;

    public StubPlantDiseaseClassifier(DiseaseCatalog catalog) {
        this.catalog = catalog;
    }

    @Override
    public Classification classify(ClassificationRequest request) {
        int seed = Math.floorMod(Arrays.hashCode(request.image()), 1000);
        List<DiseaseCatalog.Crop> crops = catalog.crops();
        DiseaseCatalog.Crop crop = catalog.findCrop(request.crop()).orElse(crops.get(seed % crops.size()));
        List<DiseaseCatalog.Disease> diseases = crop.doencas();
        // Uma em cada quatro fotos sai saudável, para a demonstração mostrar os dois caminhos.
        String disease = seed % 4 == 0 || diseases.isEmpty()
                ? DiseaseCatalog.HEALTHY
                : diseases.get(seed % diseases.size()).id();
        double confidence = 0.55 + (seed % 40) / 100.0;
        return new Classification(crop.id(), disease, confidence, MODEL, true,
                "Resultado simulado: nenhum modelo analisou esta foto.",
                "Ligue a análise por IA (DOENCAS_PROVEDOR=ia ou auto, com a chave do Gemini) para ler a foto de verdade.");
    }
}
