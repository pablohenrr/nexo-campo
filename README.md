# NEXO Campo

Gestão da fazenda a partir do que acontece no campo. Quem está na lavoura conta o que aconteceu por
texto, áudio ou foto; o sistema entende, registra no talhão certo e o dono acompanha tudo no mapa, com
alertas de clima, notícias do agro, evidências e análise de doença em fotos.

- **Demo:** https://nexo-campo-c02.pages.dev (conta de demonstração `demo@nexocampo.local` / `password`)
- **Vídeo:** https://drive.google.com/drive/folders/1HZ0K3H55k6ldtvCe6sJEC84TPTeiwaXx?usp=sharing
- **Trilha:** Logística & automação

> A API roda no plano gratuito do Render. Se ficou parada, o primeiro acesso pode levar cerca de 1 minuto.

## O problema

A informação da fazenda nasce no campo e se perde no caminho: o funcionário avisa por mensagem ou de
boca, o registro fica no caderno ou na memória e o dono não sabe o que foi feito, onde, quando nem quanto
custou. Problemas como pragas e doenças são vistos tarde, sem foto nem histórico, e na lavoura o sinal de
internet falha.

O NEXO Campo automatiza esse fluxo: o relato do campo vira registro estruturado (atividade ou ocorrência)
no talhão citado, com evidências, histórico e alertas, inclusive sem internet.

## Funcionalidades

| Área | O que faz |
| --- | --- |
| Conta | Cadastro com telefone, login por e-mail e senha ou Google, perfil com dados pessoais |
| Fazenda e talhões | Contorno da propriedade e talhões desenhados no mapa de satélite, com maquete 3D do relevo; editar e apagar |
| Mensagens | Assistente de campo: texto, áudio ou foto viram atividade ou ocorrência no talhão citado; se o talhão não existe, nada é gravado e o assistente pergunta |
| Atividades | Histórico por mês, filtro por talhão e tipo, custos; ocorrências com severidade, resolver e reabrir |
| Evidências | Fotos, áudios, vídeos e PDFs por talhão; análise de doença na foto com sintomas, confiança e próximo passo |
| Alertas | Avisos do INMET e previsão do Open-Meteo cruzados com a localização de cada fazenda |
| Notícias | Fontes públicas do agro com resumo, da mais nova para a mais antiga |
| Sem internet | Relatos guardados no aparelho e enviados ao reconectar, sem duplicar; telas já abertas funcionam offline |

Fora do MVP por enquanto: envio de SMS (o telefone é guardado, nenhum SMS é enviado, porque tem custo) e
o canal de WhatsApp (a ingestão é a mesma do app, mas o webhook do WhatsApp Cloud API não foi ligado).

## Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Web | React 19, TypeScript, Vite, Tailwind, TanStack Query, MapLibre, Three.js, service worker e IndexedDB (offline) |
| API | Java 21, Spring Boot 3 (virtual threads), Spring Security com JWT e Google OAuth, Flyway |
| Banco | PostgreSQL com PostGIS (geometria dos talhões e fazendas) |
| Interpretação | Gemini (texto e foto) e Whisper na Groq (áudio), por API compatível com OpenAI; modo simulado sem chaves |
| Dados externos | INMET, Open-Meteo, MapTiler e feeds públicos de notícias |
| Hospedagem | Cloudflare Pages (web), Render (API em Docker) e Neon (banco) |

## Arquitetura

```
Navegador (PWA) ──► Cloudflare Pages ──/api──► API Spring Boot (Render) ──► PostgreSQL + PostGIS (Neon)
                    (build da web e                 │
                     repasse de /api)                ├─► Gemini / Groq (interpretação de relatos e fotos)
                                                    └─► INMET, Open-Meteo, feeds de notícias (agendados)
```

```
apps/api   API em Spring Boot: monólito modular em modules/ (identidade, fazenda, atividades,
           evidências, ingestão de mensagens, ocorrências, alertas, notícias, diagnóstico)
apps/web   Web em React, organizada por funcionalidade em src/features/
docs       Contratos da API, decisões e guia de deploy
```

A web chama a API sempre pelo mesmo domínio (`/api`): no Docker o Nginx faz o repasse, e no Cloudflare
Pages são as funções em `apps/web/functions`. Os relatos passam por um interpretador que devolve JSON
validado por schema; o sistema só grava quando identifica o talhão.

Documentação da API: [endpoints](docs/api/README.md), [ingestão com IA](docs/api/ingestao-ia.md),
[doenças em plantas](docs/api/diagnostico-doencas.md), [login com Google](docs/api/google-oauth.md).
Decisões: [ADR 0001, IA e ingestão](docs/adr/0001-ia-e-ingestao.md).

## Rodar localmente

Pré-requisitos: Docker, Java 21, Maven 3.9 e Node 22 ou mais novo.

1. Configuração e banco, na raiz do repositório:

   ```powershell
   Copy-Item .env.example .env
   docker compose up -d postgres
   ```

   No `.env`, troque as senhas do banco e defina `JWT_SECRET` com pelo menos 32 bytes aleatórios.

2. API (porta 8080), em `apps/api`, com as variáveis do `.env` carregadas no terminal:

   ```powershell
   $env:SPRING_PROFILES_ACTIVE = "dev"
   mvn spring-boot:run
   ```

   O perfil `dev` cria a conta de demonstração `demo@nexocampo.local` / `password`, com a
   Fazenda NEXO e os talhões 01 (soja) e 02 (milho).

3. Web (porta 5173), em `apps/web`:

   ```powershell
   npm ci
   npm run dev
   ```

   Abra `http://localhost:5173`. Para o mapa de satélite, copie `apps/web/.env.example` para
   `apps/web/.env.local` e informe a chave pública do MapTiler.

### IA, clima e modelo de doenças

Sem chaves, tudo funciona em modo simulado (`stub`), sem rede, e a interface marca o que é simulado.
Para a demonstração real:

| Variável | Valor | Efeito |
| --- | --- | --- |
| `AI_PROVIDER` | `openai-compatible` | Liga a IA (Gemini) para interpretar mensagens e analisar fotos |
| `AI_CHAT_API_KEY` | chave grátis do [Google AI Studio](https://aistudio.google.com/apikey) | Texto e foto |
| `AI_TRANSCRIPTION_API_KEY` | chave grátis da [Groq](https://console.groq.com/keys) | Áudio (Whisper) |
| `ALERTAS_FONTES`, `NOTICIAS_FONTES` | `reais` | INMET, Open-Meteo e feeds públicos (sem chave) |
| `DOENCAS_PROVEDOR` | `auto` (padrão) | Análise de doença pela IA de visão quando a IA está ligada |

O plano gratuito do Gemini pode usar o conteúdo enviado para melhorar os produtos do Google: serve para a
demonstração, não para dados reais de produtor.

## Testes e qualidade

```powershell
cd apps/api; mvn test
cd apps/web; npm test; npm run lint; npm run build
```

## Deploy

Hospedagem gratuita (Neon, Render e Cloudflare Pages): [docs/deploy-gratuito.md](docs/deploy-gratuito.md).

`docker-compose.prod.yml` sobe banco, API e web. O Nginx da web serve o build e encaminha `/api` (e o
login com Google) para a API, no mesmo domínio.

```powershell
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

Variáveis de produção, além das de banco e IA:

| Variável | Exemplo | Por quê |
| --- | --- | --- |
| `JWT_SECRET` | 32+ bytes aleatórios | Obrigatória; a API não sobe sem ela |
| `PUBLIC_URL` | `https://nexocampo.app` | Origem liberada no CORS e destino do login com Google |
| `SESSION_COOKIE_SECURE` | `true` | Cookie do OAuth só em HTTPS |
| `GOOGLE_REDIRECT_URI` | `https://nexocampo.app/login/oauth2/code/google` | Mesma URL cadastrada no Google Cloud |
| `VITE_MAPTILER_KEY` | chave pública com domínio restrito | Entra no build da web |
| `WEB_PORT` | `80` | Porta publicada da web |

Coloque HTTPS na frente (proxy do provedor, Caddy ou Cloudflare): o service worker do modo offline e o
cookie seguro exigem HTTPS fora de localhost. Fotos e documentos ficam no volume `evidencias`; faça backup dele junto com o banco.

## Roteiro de demonstração

1. Entre com a conta de demonstração e abra a Fazenda NEXO no mapa.
2. Em Mensagens, envie "Plantei milho no Talhão 02 hoje": a atividade aparece em Atividades e no
   histórico do talhão.
3. Envie "Vi lagarta no Talhão 10": esse talhão não existe, então nada é gravado e o assistente pede o
   talhão.
4. Em Evidências, envie a foto de uma folha doente e analise. Aparecem a doença provável, a confiança, os
   sintomas vistos e o próximo passo; a doença provável vira ocorrência do talhão com a foto anexada.
5. Em Atividades, aba Ocorrências, marque a ocorrência como resolvida.
6. Em Alertas, veja os avisos de clima da região da fazenda.
7. Sem internet, um relato enviado em Mensagens fica guardado no aparelho e sai sozinho quando a conexão
   volta.

## Equipe

- Cauã
- João
- Pablo
- Gustavo
