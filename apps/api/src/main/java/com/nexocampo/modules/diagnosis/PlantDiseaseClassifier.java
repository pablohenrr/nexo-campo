package com.nexocampo.modules.diagnosis;

/**
 * Porta para o modelo de doenças em plantas. O adaptador recebe a foto e devolve a classificação crua;
 * a regra de negócio (limiar, catálogo, inconclusivo) fica no {@link DiagnosisService}.
 */
public interface PlantDiseaseClassifier {

    Classification classify(ClassificationRequest request);

    /**
     * @param image       bytes da foto (JPEG, PNG ou WebP, já validados no upload da evidência)
     * @param contentType tipo da imagem
     * @param crop        id da cultura no catálogo, quando conhecida; {@code null} deixa o modelo decidir
     */
    record ClassificationRequest(byte[] image, String contentType, String crop) {}

    /**
     * @param crop       id da cultura reconhecida ou informada
     * @param disease    id da doença no catálogo, ou {@code saudavel}
     * @param confidence confiança entre 0 e 1
     * @param model      nome e versão do modelo, gravados junto ao resultado
     * @param simulated  {@code true} quando o resultado não veio de um modelo real
     * @param symptoms   o que o modelo viu na foto, em português; {@code null} se ele não descreve
     * @param nextStep   próximo passo sugerido para confirmar ou agir; {@code null} se ele não sugere
     */
    record Classification(
            String crop,
            String disease,
            double confidence,
            String model,
            boolean simulated,
            String symptoms,
            String nextStep) {

        public Classification(String crop, String disease, double confidence, String model, boolean simulated) {
            this(crop, disease, confidence, model, simulated, null, null);
        }
    }
}
