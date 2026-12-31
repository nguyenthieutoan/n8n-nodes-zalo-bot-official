# Zalo Bot — Agent Guide

> This document helps AI Agents understand and use this node when building n8n workflows.

## Overview

| Property | Value |
|----------|-------|
| **Package** | `n8n-nodes-zalo-bot-official` |
| **Node Type** | Regular Action Node (`usableAsTool: true`) + Webhook Trigger Node |
| **Connection Type** | Input/Output: `Main` |
| **Credential** | `zaloBotApi` (`Zalo Bot API`) |
| **n8n displayName** | `Zalo Bot` / `Zalo Bot Trigger` |
| **API Base URL** | `https://bot-api.zaloplatforms.com/bot{BOT_TOKEN}/{method}` |
| **Official Docs** | [https://bot.zaloplatforms.com/docs](https://bot.zaloplatforms.com/docs) |

## What This Node Does

Integrates with the **Zalo Bot Platform** (not legacy Zalo OA OAuth v4) to send and receive messages in 1-1 and group chats:
- **Zalo Bot** (`zaloBot`):
  - **Message**: `sendMessage` (plain, Markdown, HTML, or `text_styles`), `sendPhoto` (URL max 2MB / binary upload max 10MB), `sendFile` (URL max 20MB / binary upload max 50MB), `sendSticker`, `sendVoice` (`.aac`, URL or binary upload max 16MB, 1-1 and group chats), `sendChatAction` (`typing`, `upload_photo`, `record_voice`).
  - **Bot**: `getMe`, `getWebhookInfo`, `testWebhook`.
- **Zalo Bot Trigger** (`zaloBotTrigger`):
  - Auto-manages webhook lifecycle (`setWebhook`, `getWebhookInfo`, `deleteWebhook`) with SHA-256 `X-Bot-Api-Secret-Token` validation.
  - Supports filtering on `message.text.received`, `message.image.received`, `message.file.received`, `message.link.received`, `message.sticker.received`, `message.voice.received`, `message.unsupported.received`, or `*`.

## Credentials Setup

1. Create a bot on [Zalo Bot Platform](https://bot.zaloplatforms.com) (or Zalo Bot Creator mini app).
2. Copy the long-lived **Bot Token** formatted as `{bot_id}:{secret_key}`.
3. In n8n: **Credentials** → **Add credential** → Select **"Zalo Bot API"**, paste the Bot Token, and click **Test Connection**.

## Connection Types

| Direction | Type | Description |
|-----------|------|-------------|
| Input | `Main` | Receives items (JSON and optional Binary Data for photo/file/voice uploads) |
| Output | `Main` | Returns Zalo Bot API responses or incoming webhook event payloads |

## How to Use in Workflows

### Pattern 1: AI Chatbot with Typing Indicator
```
Zalo Bot Trigger → Zalo Bot (Send Chat Action: typing) → AI Agent → Zalo Bot (Send Text Message)
```

### Pattern 2: Send Generated Document / Report
```
Generate PDF (Binary: data) → Zalo Bot (Send File, Input Type: Binary File)
```

## Gotchas & Known Issues

- **Public HTTPS Webhook Required**: `Zalo Bot Trigger` requires a publicly accessible HTTPS URL (Zalo rejects `localhost` and private IPs).
- **Webhook vs. Polling Mutual Exclusion**: Do not call `/getUpdates` on the same Bot Token while `Zalo Bot Trigger` is active — calling `getUpdates` clears the registered webhook on Zalo's servers.
- **Group Chat Behavior**: In group chats, Zalo's server only delivers events when a user `@mentions` the bot or replies/quotes one of the bot's messages. Use `message.chat.id` as `chatId` when replying.
- **Long-Lived Token**: Unlike Zalo OA, Zalo Bot Platform tokens do **not** expire automatically unless regenerated manually in Zalo Bot Manager.
