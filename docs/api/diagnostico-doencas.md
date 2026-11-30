# Doenças em plantas

A foto de um talhão (evidência do tipo `FOTO`) pode passar pelo modelo de doenças. O resultado fica
gravado junto da foto e do talhão, na tabela `diagnostico`. É uma hipótese do modelo, não um
diagnóstico confirmado: a interface mostra a confiança e pede confirmação no campo. Uma doença
provável pode virar ocorrência do talhão (categoria `DOENCA`, com a foto anexada) por escolha da pessoa.

## Endpoints

| Método | Endpoint | O que faz |
| --- | --- | --- |
| POST | `/api/evidencias/{evidenciaId}/diagnosticos` | Analisa a foto. Corpo opcional: `{ "cultura": "soja" }` |
| GET | `/api/talhoes/{talhaoId}/diagnosticos` | Leituras do talhão, da mais nova para a mais antiga |
| GET | `/api/diagnosticos/catalogo` | Plantas e doenças que o modelo reconhece |
| GET | `/api/evidencias/{evidenciaId}/arquivo` | Arquivo da evidência (para exibir a foto) |

Sem `cultura`, a API tenta reconhecer a cultura pelo texto do talhão ("Soja safra 25/26" vira `soja`).
Foto de outra conta responde 400 `Evidência não encontrada`. Se o modelo não responder, a API devolve
503 com a mensagem, sem gravar nada.

Resposta:

```json
{
  "id": "…",
  "talhaoId": "…",
  "evidenciaId": "…",
  "cultura": "soja",
  "nomeCultura": "Soja",
  "doenca": "ferrugem_asiatica",
  "nomeDoenca": "Ferrugem-asiática",
  "resultado": "DOENCA_PROVAVEL",
  "confianca": 0.910,
  "modelo": "nexo-doencas-v1",
  "simulado": false,
  "sintomas": "Pústulas marrons na face de baixo da folha.",
  "recomendacao": "Confira o baixeiro de outras plantas do talhão.",
  "criadoEm": "2026-11-28T14:00:00-03:00"
}
```

`resultado`:

- `DOENCA_PROVAVEL`: confiança no limiar ou acima e doença presente no catálogo da cultura.
- `SAUDAVEL`: o modelo respondeu `saudavel` com confiança no limiar ou acima.
- `INCONCLUSIVO`: confiança abaixo do limiar (padrão 0,6) ou doença fora do catálogo.

## Catálogo

`apps/api/src/main/resources/diagnostico/catalogo-doencas.json` lista culturas, termos para reconhecer
a cultura no texto do talhão e doenças com id e nome. A versão inicial (soja, milho, café, cana e
tomate) é uma proposta: ajuste ao que o modelo foi treinado para reconhecer. Os ids de doença do
catálogo precisam ser os mesmos que o modelo devolve.

## Provedores

| `DOENCAS_PROVEDOR` | O que faz |
| --- | --- |
| `auto` (padrão) | Usa a IA de visão quando `AI_PROVIDER=openai-compatible`; sem IA configurada, resultado simulado |
| `ia` | IA de visão (Gemini pelo formato da OpenAI, a mesma chave `AI_CHAT_API_KEY` da ingestão). Não sobe sem a IA configurada |
| `http` | Modelo próprio servido por HTTP, no contrato abaixo |
| `stub` | Resultado simulado e estável, marcado `simulado: true`, sem rede |

Com a IA de visão, o prompt (`ai/plant-disease.prompt.md`) manda o modelo escolher só doenças do
catálogo, responder `inconclusivo` quando a foto não serve e descrever os sintomas vistos e um próximo
passo seguro, sem receitar produto. O serviço ainda confere o id e o limiar antes de chamar algo de
doença provável. O plano gratuito do Gemini pode usar o conteúdo enviado para melhorar os produtos do
Google: serve para a demonstração, não para dados reais de produtor (decisão dos sócios).

Outras variáveis:

| Variável | Padrão | Uso |
| --- | --- | --- |
| `DOENCAS_MODELO_URL` | vazio | Endereço completo do endpoint de classificação (obrigatório com `http`) |
| `DOENCAS_TIMEOUT` | `30s` | Tempo máximo de resposta do modelo `http` |
| `DOENCAS_LIMIAR_CONFIANCA` | `0.6` | Abaixo disso o resultado é inconclusivo |

## Modelo próprio (`http`)

Contrato esperado (`POST multipart/form-data` em `DOENCAS_MODELO_URL`):

- campo `imagem`: a foto (JPEG, PNG ou WebP);
- campo `cultura` (opcional): id da cultura no catálogo.

Resposta JSON:

```json
{
  "cultura": "soja",
  "doenca": "ferrugem_asiatica",
  "confianca": 0.91,
  "modelo": "nexo-doencas-v1",
  "sintomas": "Pústulas marrons na face de baixo das folhas do baixeiro.",
  "recomendacao": "Confira outras plantas do talhão."
}
```

`doenca` é o id do catálogo, `saudavel` ou `inconclusivo`; `confianca` vai de 0 a 1; `sintomas` e
`recomendacao` são opcionais. O adaptador fica em `HttpPlantDiseaseClassifier`; outro formato de
modelo entra como outro adaptador de `PlantDiseaseClassifier`, escolhido em `DiseaseClassifierConfig`.
