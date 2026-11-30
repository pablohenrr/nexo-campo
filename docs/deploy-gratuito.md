# Deploy gratuito (Neon + Render + Cloudflare Pages)

Tudo no plano grátis, sem cartão. Siga na ordem: cada passo usa um endereço do anterior.

| Peça | Serviço | Arquivos do repositório |
| --- | --- | --- |
| Banco PostgreSQL + PostGIS | Neon | migrações em `apps/api/src/main/resources/db` |
| API Spring Boot (Docker, 512 MB) | Render | `render.yaml`, `apps/api/Dockerfile`, `application-prod.yml` |
| Web (Vite) | Cloudflare Pages | `apps/web/functions` (repasse de `/api`), `apps/web/public/_headers` |
| API acordada | UptimeRobot | — |

Como funciona: a web chama `/api/...` no próprio domínio, e as funções do Pages repassam para a API no
Render (igual ao `nginx.conf` do Docker). Não há CORS nem URL da API no build. O login com Google também
passa pelo domínio da web. Fotos e áudios ficam no Postgres (`STORAGE_TYPE=database`), porque o disco do
Render grátis é apagado a cada deploy ou reinício. Limite de 25 MB por arquivo.

Nenhuma chave vai para o Git: todas são coladas nos painéis.

## 1. Neon (banco)

1. Crie a conta em neon.com e um projeto: Postgres 16, região **AWS US East 1 (N. Virginia)**.
2. Em **Connect**, desligue **Connection pooling** (o Flyway precisa da conexão direta) e anote host,
   banco, usuário e senha.
3. Monte a URL JDBC, sem usuário e senha nela:
   `jdbc:postgresql://ep-xxxx.us-east-1.aws.neon.tech/neondb?sslmode=require`

As extensões `postgis` e `uuid-ossp` são criadas pela primeira migração, quando a API sobe.

## 2. Render (API)

1. O código com estes arquivos precisa estar no GitHub (na branch que será publicada).
2. Em render.com: **New → Blueprint**, escolha o repositório e a branch. O Render lê o `render.yaml`.
3. Preencha as variáveis pedidas:
   - `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`: do Neon.
   - `CORS_ALLOWED_ORIGINS` e `GOOGLE_FRONTEND_ORIGIN`: o endereço da web. Ainda não existe; use
     `https://nexo-campo.pages.dev` e corrija no passo 4 se o Pages der outro nome.
   - `AI_CHAT_API_KEY` (Gemini) e `AI_TRANSCRIPTION_API_KEY` (Groq). Sem chaves, troque `AI_PROVIDER`
     para `stub` (respostas simuladas).
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`: deixe vazio por enquanto (passo 4).
   - `JWT_SECRET` é gerado pelo Render.
4. O primeiro build leva de 5 a 10 minutos. Teste `https://<api>.onrender.com/api/saude`: deve responder
   `{"situacao":"ATIVO", ...}`.

O perfil `prod` cria a conta de demonstração `demo@nexocampo.local` / `password` e a Fazenda NEXO. Para
um banco sem dados demo, defina `FLYWAY_LOCATIONS=classpath:db/migration` antes do primeiro deploy.

## 3. Cloudflare Pages (web)

1. Em dash.cloudflare.com: **Workers & Pages → Create → Pages → Connect to Git** (é a aba Pages, não
   Workers). Escolha o repositório e a branch.
2. Configuração do build:
   - Framework preset: **Vite** (ou nenhum)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `apps/web`
3. Variáveis de ambiente (Production):
   - `API_ORIGIN` = `https://<api>.onrender.com` (sem barra no fim)
   - `VITE_MAPTILER_KEY` = chave do MapTiler
   - `NODE_VERSION` = `22`
4. Salve e publique. Anote o endereço (`https://<projeto>.pages.dev`). Se for diferente do que pôs no
   Render, corrija `CORS_ALLOWED_ORIGINS` e `GOOGLE_FRONTEND_ORIGIN` lá (o Render reinicia sozinho).
5. No MapTiler (Account → Keys), adicione a origem **sem protocolo**: `<projeto>.pages.dev`.

## 4. Login com Google (opcional)

No Google Cloud, no cliente OAuth Web já existente:
- Authorized JavaScript origins: `https://<projeto>.pages.dev`
- Authorized redirect URIs: `https://<projeto>.pages.dev/login/oauth2/code/google`

No Render: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`GOOGLE_REDIRECT_URI=https://<projeto>.pages.dev/login/oauth2/code/google` e `GOOGLE_OAUTH_ENABLED=true`.

## 5. UptimeRobot (API acordada)

O Render grátis dorme após 15 minutos sem acesso e leva cerca de 1 minuto para acordar. Em
uptimerobot.com, crie um monitor **HTTP(s)** para `https://<api>.onrender.com/api/saude` a cada 5 minutos.
As 750 horas grátis do Render por mês bastam para manter a API ligada o mês todo.

## Conferência final

- `https://<projeto>.pages.dev/api/saude` responde `ATIVO` (prova que o repasse funciona).
- Entrar com a conta demo, abrir a fazenda no mapa e enviar uma foto em Evidências.
- Modo offline: depois de abrir o app uma vez com internet, recarregue sem rede; o app abre e os relatos
  ficam na fila até a conexão voltar. O service worker só funciona em HTTPS, o que o Pages já oferece.
