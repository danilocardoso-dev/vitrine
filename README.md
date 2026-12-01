# VitrineSaaS — Vitrine Multiempresa com WhatsApp, Node.js, Firebase e PHP

Sistema SaaS multiempresa onde qualquer loja pode se cadastrar, personalizar sua vitrine, publicar produtos com fotos e receber pedidos formatados diretamente no **WhatsApp**, com avaliações e comentários dos clientes.

## Arquitetura

- **Frontend (`frontend/`)**: PHP 8 puro (sem dependência de Composer), com roteador próprio (`public/index.php`), sessões seguras, CSRF, upload multipart via cURL e sacola por loja em JavaScript.
- **Backend (`backend/`)**: API REST em Node.js + Express (`src/server.js`) com suporte a **Firebase** (Firestore + Firebase Storage + Firebase Authentication) e modo local automático (`JSON` + `/uploads`) para testar imediatamente sem credenciais.
- **Regras Firebase (`firebase/`)**: modelos prontos de `firestore.rules` e `storage.rules`.

---

## Como rodar rápido (modo local / demo)

### 1. Instalar dependências do backend

```powershell
cd c:\Projetos\vitrine\backend
npm install
```

### 2. Iniciar Backend + Frontend

Você pode rodar o script único na raiz do projeto:

```powershell
cd c:\Projetos\vitrine
.\start-dev.ps1
```

Ou abrir dois terminais:

- **Terminal 1 (Node.js):**
  ```powershell
  cd c:\Projetos\vitrine\backend
  npm run dev
  ```
- **Terminal 2 (PHP 8 / XAMPP):**
  ```powershell
  cd c:\Projetos\vitrine
  C:\xampp\php\php.exe -S localhost:8000 -t frontend/public frontend/public/index.php
  ```

Acesse: **http://localhost:8000**

No primeiro boot local, duas vitrines de exemplo são criadas automaticamente:
- `cafe@demo.com` / senha `123456` (`/loja/cafe-sabor`)
- `moda@demo.com` / senha `123456` (`/loja/moda-urbana`)

---

## Como conectar ao Firebase real

1. Crie um projeto no [Firebase Console](https://console.firebase.google.com/).
2. Ative:
   - **Authentication** -> Método de login **E-mail/senha**
   - **Firestore Database** -> Criar banco de dados
   - **Storage** -> Ativar bucket de armazenamento
3. Em **Configurações do projeto -> Contas de serviço**, clique em **Gerar nova chave privada** e salve o arquivo como:
   `c:\Projetos\vitrine\backend\serviceAccountKey.json`
4. Em **Configurações do projeto -> Geral**, copie o **ID do projeto**, o **Bucket do Storage** (ex.: `seu-projeto.firebasestorage.app`) e a **Chave da API da Web**.
5. Edite `c:\Projetos\vitrine\backend\.env`:

```env
PORT=3001
STORAGE_DRIVER=firebase
PUBLIC_API_URL=http://localhost:3001
FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json
FIREBASE_PROJECT_ID=seu-projeto-id
FIREBASE_STORAGE_BUCKET=seu-projeto.firebasestorage.app
FIREBASE_WEB_API_KEY=sua-web-api-key
```

6. Reinicie o backend Node.js. A página inicial exibirá o indicador **Firebase (Firestore + Storage)**.

---

## Endpoints principais da API Node.js

- `GET /api/health` — Status e driver ativo (`firebase` ou `local`)
- `POST /api/auth/register` — Cadastra empresa + vitrine
- `POST /api/auth/login` — Autentica empresa
- `GET /api/stores` — Lista vitrines públicas
- `GET /api/stores/:slug` — Catálogo e filtros da vitrine
- `GET /api/stores/:slug/products/:id` — Detalhe do produto + avaliações
- `POST /api/stores/:slug/products/:id/reviews` — Envia nota (1–5) e comentário
- `GET/PUT /api/my/store` e `POST /api/my/store/media` — Configurações, logo e banner da loja
- `GET/POST/PUT/DELETE /api/my/products` — CRUD de produtos com até 5 fotos
- `GET/DELETE /api/my/reviews` — Moderação de comentários pela empresa
