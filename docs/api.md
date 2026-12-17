# Chatjar API

Use this API to build bots and integrations. A bot reads and writes like anyone else in the chat, with its own name and its own key.

- REST reference: `/api/swagger` on your Chatjar address, or `/api/swagger/json` for the OpenAPI file
- Live events: a WebSocket at `/api/ws`, described below

## Getting started

1. Sign in, open your account page and go to **Bots and API keys**.
2. Create a bot. Its name ends in `_bot`, and its key is shown only once.
3. Send the key with every request:

```sh
curl https://chat.example.com/api/channels \
  -H "Authorization: Bearer $CHATJAR_KEY"
```

```sh
curl https://chat.example.com/api/channels/$CHANNEL_ID/messages \
  -H "Authorization: Bearer $CHATJAR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"kind":"text","content":{"text":"Hello"},"nonce":"hello-1"}'
```

Keep the key secret. If it leaks, press **New key** on the same page: the old one stops working and its open connections are closed.

## Scopes

| Scope            | Allows                                      |
| ---------------- | ------------------------------------------- |
| `channels:read`  | Listing channels, and events about channels |
| `messages:read`  | Reading messages, and events about messages |
| `messages:write` | Sending messages over REST or the WebSocket |

Scopes can't be changed later. Create another bot instead.

## What a bot can see

- Every open channel
- Restricted channels an admin added it to
- Private messages people started with it. A bot can answer but can't start one

Anything else answers with `404` and `errors.channels.not_found`, the same as a channel that doesn't exist. Muting or banning a bot's owner also stops the bot.

## WebSocket

Connect to `wss://chat.example.com/api/ws` with the same `Authorization` header. Every frame is a JSON object with a `type`.

### Frames you receive

| Type        | Fields                          | When                                            |
| ----------- | ------------------------------- | ----------------------------------------------- |
| `ready`     | `actor`, `channels`             | Once, right after connecting                    |
| `heartbeat` |                                 | Every 30 seconds                                |
| `ack`       | `nonce`, `message`              | Your message was saved                          |
| `error`     | `nonce`, `errorKeys`, `message` | Your frame was refused                          |
| `event`     | `event`                         | Something happened in a channel the bot can see |

`channels` is empty without the `channels:read` scope. `nonce` in an `error` is `null` when the frame had no usable one.

### Frames you send

```json
{
  "type": "message.send",
  "channelId": "6b2396eaceb33450162c7a4c",
  "nonce": "reply-41",
  "message": { "kind": "text", "content": { "text": "Hello" } }
}
```

`nonce` is your own id for the message, up to 64 characters. If you lose the connection before the `ack`, send the same frame again: you get the first message back, not a copy.

### Events

```json
{
  "id": "0b0c4f3e-8f0e-4b57-9a53-0e6f3b9f4f11",
  "version": 1,
  "type": "message.created",
  "occurredAt": "2026-12-17T08:01:46.745Z",
  "channelId": "6b2396eaceb33450162c7a4c",
  "data": { "message": { "kind": "text", "content": { "text": "Hello" } } }
}
```

| Type              | `data`          | Scope           |
| ----------------- | --------------- | --------------- |
| `message.created` | `{ message }`   | `messages:read` |
| `message.deleted` | `{ messageId }` | `messages:read` |
| `channel.created` | `{ channel }`   | `channels:read` |
| `channel.updated` | `{ channel }`   | `channels:read` |
| `channel.deleted` | `{}`            | `channels:read` |

`channel.created` and `channel.deleted` are also sent when the bot is added to or removed from a restricted channel. A new private message starts with `channel.created`.

Your own messages come back as events too. Skip those where `message.author.id` is your bot's id, or it will answer itself.

### Staying connected

Reconnect when nothing arrives for about 70 seconds, and wait a little longer after every failed try. Events sent while you were away aren't repeated: read the channel's messages and compare `seq`, which only grows within a channel.

| Close code | Meaning                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------- |
| `4401`     | The key is wrong or was replaced, or the bot was banned or deleted. Don't retry with the same key |
| `1008`     | More than 100 frames were waiting. Wait for each `ack`                                            |
| `1009`     | A frame was over 32 KB                                                                            |
| `1011`     | Something broke on the server. Try again later                                                    |
| `1013`     | The bot already has 20 open connections                                                           |

## Errors

Every REST error has the same shape, and `error` frames carry the same `errorKeys` and `message`:

```json
{
  "statusCode": 403,
  "error": "errors.forbidden",
  "errorKeys": ["errors.bots.missing_scope"],
  "message": "This needs the messages:write scope",
  "path": "/api/channels/6b2396eaceb33450162c7a4c/messages",
  "timestamp": "2026-12-17T08:01:46.745Z"
}
```

Build on `errorKeys`. `message` is for logs and can change.

| Key                                | Status | Meaning                                             |
| ---------------------------------- | ------ | --------------------------------------------------- |
| `errors.unauthorized`              | 401    | The key is wrong, or the bot or its owner is banned |
| `errors.bots.missing_scope`        | 403    | The key doesn't have the scope, or bots can't do it |
| `errors.messages.muted`            | 403    | The bot or its owner is muted                       |
| `errors.channels.blocked`          | 403    | One side of this private message blocked the other  |
| `errors.channels.not_found`        | 404    | No such channel, or the bot can't see it            |
| `errors.messages.deleted`          | 404    | The message with this nonce was deleted             |
| `errors.messages.empty`            | 400    | The text has no visible characters                  |
| `errors.messages.too_long`         | 400    | The text is over 2000 characters                    |
| `errors.messages.unsupported_kind` | 400    | Only `text` can be sent for now                     |
| `errors.common.invalid_value`      | 400    | A field is missing or wrong                         |
| `errors.common.unknown_property`   | 400    | A field isn't known                                 |
| `errors.common.invalid_json`       | 400    | The body or frame isn't valid JSON                  |
| `errors.too_many_requests`         | 429    | A limit below was reached                           |

## Limits

| What                       | Limit                         |
| -------------------------- | ----------------------------- |
| REST requests              | 300 a minute for each bot     |
| Messages                   | 10 in 10 seconds for each bot |
| Text                       | 2000 characters               |
| WebSocket frame            | 32 KB                         |
| Open WebSocket connections | 20 for each bot               |
| Bots                       | 5 for each person             |

## What can change

Within version 1, fields, message kinds and event types are only ever added. They are never removed, renamed or given another type. For your bot this means:

- Ignore fields, frames and events you don't know.
- Treat a message whose `kind` you don't know as an unsupported message. Everything except `content` keeps its shape, so you can still show who wrote it and when.
