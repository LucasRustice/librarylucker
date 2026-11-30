# Biblioteca Digital Lucker

Plataforma web moderna para explorar, pesquisar, visualizar prévias e baixar conteúdos armazenados no Google Drive (acervos acima de 1 TB), sem login para os visitantes e sem dependência do Google Apps Script.

## Arquitetura

- **Frontend**: React + TypeScript + Tailwind CSS (compilado com Vite para `dist/`).
- **Backend em Produção**: Cloudflare Workers (`src/worker.js`) com static assets (`wrangler.toml`) e Google Drive API v3 (escopo somente leitura `drive.readonly`).
- **Preview Local**: Servidor Express (`server.ts`) que executa o mesmo roteador Web Standard de `src/worker.js` sobre `/api/*`.
- **Segurança**: Credenciais da Service Account mantidas exclusivamente em Secrets do servidor; validação de confinamento à pasta raiz (`1BF4wr1jUg4QcCw-iVNDPokMt9C-nCtOv`) em todas as rotas; streaming direto para downloads e prévias sem cópia para R2.

## Como configurar o Google Drive (Service Account)

1. No Google Cloud Console, ative a **Google Drive API**.
2. Crie uma **Conta de Serviço** (*Service Account*) e gere uma chave JSON.
3. No Google Drive, abra a pasta principal (`1BF4wr1jUg4QcCw-iVNDPokMt9C-nCtOv`) e compartilhe-a com o `client_email` da conta de serviço com permissão de **Leitor** (*Viewer*).

## Variáveis de Ambiente

Copie `.env.example` para `.env` localmente (nunca envie `.env` ao GitHub) e defina:

- `GOOGLE_SERVICE_ACCOUNT_JSON`: Conteúdo completo do JSON da conta de serviço em uma linha (ou use `GOOGLE_CLIENT_EMAIL` + `GOOGLE_PRIVATE_KEY`).
- `GOOGLE_DRIVE_ROOT_FOLDER_ID`: `1BF4wr1jUg4QcCw-iVNDPokMt9C-nCtOv`
- `LIBRARY_TIMEZONE`: `America/Sao_Paulo`

## Execução Local

```bash
npm install
npm run dev
```

## Publicação no Cloudflare Workers

1. Faça login no Wrangler (`npx wrangler login`).
2. Configure o secret privado no Cloudflare:

```bash
npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON
```

3. Compile o frontend e publique o Worker com os assets estáticos:

```bash
npm run cf:deploy
```
