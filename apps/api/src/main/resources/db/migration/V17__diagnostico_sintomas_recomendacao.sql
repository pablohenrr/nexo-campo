-- O que o modelo viu na foto e o próximo passo sugerido, mostrados junto com o resultado.
ALTER TABLE diagnostico
    ADD COLUMN sintomas VARCHAR(1000),
    ADD COLUMN recomendacao VARCHAR(1000);
