# n8n Zalo Bot Community Node

The complete **Zalo Bot Platform** integration for n8n — send rich text messages, photos, documents/files (via URL or direct binary upload), stickers, voice messages, chat actions, run webhook diagnostics, and trigger workflows on real-time Zalo events with zero runtime dependencies.

Developed and maintained by **[Jay Nguyen (Nguyễn Thiệu Toàn)](https://nguyenthieutoan.com)**.

🛡️ **[Verified n8n Creator](https://n8n.io/creators/nguyenthieutoan)** | 💼 CEO/Founder of **[GenStaff](https://genstaff.net)**

**Connect with me:**  
[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/nguyenthieutoan) [![Facebook](https://img.shields.io/badge/Facebook-1877F2?style=flat&logo=facebook&logoColor=white)](https://www.facebook.com/nguyenthieutoan) [![Website](https://img.shields.io/badge/Website-nguyenthieutoan.com-brightgreen?style=flat)](https://nguyenthieutoan.com) [![Email](https://img.shields.io/badge/Email-me%40nguyenthieutoan.com-blue?style=flat)](mailto:me@nguyenthieutoan.com)

---

## Features

- **Zalo Bot Action Node** (`usableAsTool: true` for AI Agents):
  - **Message Resource**:
    - `Send Text Message`: Supports plain text, `Markdown` / `HTML` parse modes, or raw UTF-16 `text_styles` JSON arrays (up to 2,000 characters).
    - `Send Photo`: Send JPEG, PNG, or WebP images via public HTTPS URL (max 2MB) or direct **Binary File** upload via `multipart/form-data` (max 10MB) with optional captions.
    - `Send File`: Send documents (`.pdf`, `.doc/.docx`, `.xls/.xlsx`, `.ppt/.pptx`, `.txt`, `.csv`, etc.), archives (`.zip`, `.rar`, `.7z`, `.gz`), or images via public HTTPS URL (max 20MB) or direct **Binary File** upload (max 50MB) with optional custom `File Name` and `Caption`.
    - `Send Sticker`: Send expressive stickers using official Zalo Sticker IDs.
    - `Send Voice Message`: Send `.aac` audio recordings (max 16MB) to **1-1 or group chats** via public HTTPS URL or direct **Binary File** upload.
    - `Send Chat Action`: Display real-time bot activity indicators (`typing`, `upload_photo`, `record_voice`).
  - **Bot Resource**:
    - `Get Info`: Validates credentials and fetches details about the configured Bot (`/getMe`).
    - `Get Webhook Info`: Inspects the active webhook URL and status (`/getWebhookInfo`).
    - `Test Webhook`: Triggers an immediate Zalo Platform diagnostic probe against the configured webhook URL and returns `outcome` and `hint` (`/testWebhook`).
- **Zalo Bot Trigger Node (Webhook)**:
  - Automates webhook registration, auto-healing URL checks, and teardown lifecycle events (`/setWebhook`, `/getWebhookInfo`, `/deleteWebhook`).
  - Supports filtering by all official Zalo Bot event types: `message.text.received`, `message.image.received`, `message.file.received`, `message.link.received`, `message.sticker.received`, `message.voice.received`, and `message.unsupported.received`.
  - Implements deterministic SHA-256 `X-Bot-Api-Secret-Token` validation and gracefully acknowledges `setWebhook` / `testWebhook` verification probes with HTTP `200 OK`.
- **Zero Runtime Dependencies**: Pure Node.js multipart builder and strict n8n verification compliance prevent bundle bloat or runtime collisions.

---

## Included Nodes

| Node | Type | Description |
| :--- | :--- | :--- |
| **Zalo Bot** | Standard Action Node (AI Tool Ready) | Sends text, photos, files, stickers, voice messages, chat actions, and runs bot/webhook diagnostics. |
| **Zalo Bot Trigger** | Webhook Trigger Node | Receives real-time message events (1-1 & group mentions/replies) with automatic webhook lifecycle management. |

---

## Installation

### Via n8n Community Nodes Settings (Recommended)
1. Go to **Settings** > **Community Nodes**.
2. Click **Install a Node**.
3. Type: `n8n-nodes-zalo-bot-official`
4. Accept and install.

### For Self-Hosted n8n Instance (CLI)
```bash
npm install n8n-nodes-zalo-bot-official
```

---

## Credentials

To authenticate your node, you will need a **Bot Token** from **[Zalo Bot Platform](https://bot.zaloplatforms.com)** (or Zalo Bot Creator mini app):
- **Bot Token**: A long-lived token structured as `{bot_id}:{secret_key}`.
- Built-in **Test Connection** button verifies your token immediately against `POST https://bot-api.zaloplatforms.com/bot{token}/getMe`.

> **Note:** Webhook mode (`Zalo Bot Trigger`) and long-polling (`getUpdates`) are mutually exclusive on Zalo Bot Platform. Avoid calling `getUpdates` with the same Bot Token while a Webhook Trigger workflow is active.

---

## Local Development & Compilation

### Requirements
- Node.js `v18+` (recommended `v22+`)
- `npm`

### Steps
1. Clone this repository:
   ```bash
   git clone https://github.com/nguyenthieutoan/n8n-nodes-zalo-bot-official.git
   cd n8n-nodes-zalo-bot-official
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Lint, test, and build the node:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

---

## Local Verification using Docker Compose

A `compose.yaml` file is provided in the repository to mount your compiled output directory directly into a local n8n instance for testing:

1. Compile your TypeScript files:
   ```bash
   npm run build
   ```
2. Launch n8n using Docker Compose:
   ```bash
   docker compose up -d
   ```
3. Open `http://localhost:5678` in your browser, configure your credentials, and start adding Zalo Bot nodes to your workflows.

---

## License
[MIT](LICENSE) — Developed by [Jay Nguyen (Nguyễn Thiệu Toàn)](https://nguyenthieutoan.com).
