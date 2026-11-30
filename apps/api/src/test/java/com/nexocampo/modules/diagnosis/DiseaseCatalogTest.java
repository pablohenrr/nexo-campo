package com.nexocampo.modules.diagnosis;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class DiseaseCatalogTest {

    private final DiseaseCatalog catalog = new DiseaseCatalog(new ObjectMapper());

    @Test
    void loadsTheCatalogShippedWithTheApi() {
        assertThat(catalog.crops()).extracting(DiseaseCatalog.Crop::id)
                .contains("soja", "milho", "cafe", "cana", "tomate");
        assertThat(catalog.crops()).allSatisfy(crop -> assertThat(crop.doencas()).isNotEmpty());
    }

    @Test
    void recognizesTheCropFromFreeTextIgnoringAccents() {
        assertThat(catalog.matchCrop("Café arábica")).map(DiseaseCatalog.Crop::id).contains("cafe");
        assertThat(catalog.matchCrop("SOJA safra 25/26")).map(DiseaseCatalog.Crop::id).contains("soja");
        assertThat(catalog.matchCrop("Pastagem")).isEmpty();
        assertThat(catalog.matchCrop(null)).isEmpty();
    }

    @Test
    void stubAnswersTheSameForTheSamePhotoAndMarksItSimulated() {
        StubPlantDiseaseClassifier stub = new StubPlantDiseaseClassifier(catalog);
        PlantDiseaseClassifier.ClassificationRequest request =
                new PlantDiseaseClassifier.ClassificationRequest(new byte[] {9, 8, 7}, "image/png", "milho");

        PlantDiseaseClassifier.Classification first = stub.classify(request);

        assertThat(stub.classify(request)).isEqualTo(first);
        assertThat(first.simulated()).isTrue();
        assertThat(first.crop()).isEqualTo("milho");
        assertThat(first.confidence()).isBetween(0.0, 1.0);
    }
}
