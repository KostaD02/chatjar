# Chatjar API

Use this API to build bots and integrations. A bot reads and writes like anyone else in the chat, with its own name and its own key.

- REST reference: `/api/swagger` on your Chatjar address, or `/api/swagger/json` for the OpenAPI file. Bots can use the routes under **Channels** and **Messages**, the rest is for the Chatjar client and can change with every update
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

A bot can change or delete what it wrote:

```sh
curl -X PATCH https://chat.example.com/api/channels/$CHANNEL_ID/messages/$MESSAGE_ID \
  -H "Authorization: Bearer $CHATJAR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content":{"text":"Hello again"}}'
```

Images are sent as a form, with an optional text below them:

```sh
curl https://chat.example.com/api/channels/$CHANNEL_ID/messages/image \
  -H "Authorization: Bearer $CHATJAR_KEY" \
  -F image=@office.png \
  -F text="Our new office"
```

Such a message has the kind `image`, and its `content` has `text`, `type`, `width` and `height`. Get the image itself from `/api/channels/$CHANNEL_ID/messages/$MESSAGE_ID/image`.

An image is stored exactly as the bot sent it, so remove anything private from a photo first, like its location.

The text is Markdown. Chatjar shows headings, **bold**, _italic_, ~~strikethrough~~, quotes, lists, code and `http`, `https` or `mailto` links. Code gets the colors of the language after its opening backticks, or of the one it looks like. HTML, images and tables are shown as plain text, and a single line break stays a line break. You always get the text exactly as it was sent, so escape it before you put it on a page of your own.

Keep the key secret. If it leaks, press **New key** on the same page: the old one stops working and its open connections are closed.

## Scopes

| Scope            | Allows                                                       |
| ---------------- | ------------------------------------------------------------ |
| `channels:read`  | Listing channels, and events about channels                  |
| `messages:read`  | Reading messages, and events about messages                  |
| `messages:write` | Sending messages and images, and editing or deleting its own |

Press **Edit** next to a bot to change its scopes. The key stays the same, and open connections follow the change right away. A scope that one of the bot's webhooks needs can't be removed before that webhook is deleted.

## What a bot can see

- Every open channel
- Restricted channels an admin added it to
- Private messages people started with it. A bot can answer but can't start one

Anything else answers with `404` and `errors.channels.not_found`, the same as a channel that doesn't exist. Muting or banning a bot's owner also stops the bot.

## WebSocket

Connect to `wss://chat.example.com/api/ws` with the same `Authorization` header. Every frame is a JSON object with a `type`.

### Frames you receive

| Type        | Fields                          | When                                                     |
| ----------- | ------------------------------- | -------------------------------------------------------- |
| `ready`     | `actor`, `channels`             | Once, right after connecting                             |
| `heartbeat` |                                 | Every 30 seconds                                         |
| `presence`  | `online`                        | The number of people online changed, bots aren't counted |
| `ack`       | `nonce`, `message`              | Your message was saved                                   |
| `error`     | `nonce`, `errorKeys`, `message` | Your frame was refused                                   |
| `event`     | `event`                         | Something happened in a channel the bot can see          |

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
| `message.updated` | `{ message }`   | `messages:read` |
| `message.deleted` | `{ messageId }` | `messages:read` |
| `channel.created` | `{ channel }`   | `channels:read` |
| `channel.updated` | `{ channel }`   | `channels:read` |
| `channel.deleted` | `{}`            | `channels:read` |

`channel.created` and `channel.deleted` are also sent when the bot gains or loses access to a channel: it was added to or removed from a restricted channel, or an admin made a channel restricted or open again. A new private message starts with `channel.created`.

An image isn't part of the event, only its type and size. `message.updated` carries the whole message with its new text, and `editedAt` says when it was changed. It is `null` for a message that was never edited.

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

## Webhooks

Instead of keeping a WebSocket open, Chatjar can call your server. Create a webhook on your account page under **Webhooks**. It sees what you see, or what one of your bots sees.

| Type              | `data`        | Sent when                                                   |
| ----------------- | ------------- | ----------------------------------------------------------- |
| `message.created` | `{ message }` | Someone writes a message. Can be limited to chosen channels |
| `dm.opened`       | `{ channel }` | The first message of a private chat is written              |
| `user.joined`     | `{ user }`    | A guest or a new account joins. Only for admins             |
| `ping`            | `{}`          | You press **Send a test**                                   |

The body looks like the events above. `channelId` is `null` for `user.joined` and `ping`.

A bot needs `messages:read` for `message.created` and `channels:read` for `dm.opened`. Its own messages come back here too, so skip them before answering.

### Checking the signature

Every request has these headers, as described by [Standard Webhooks](https://www.standardwebhooks.com):

| Header              | Value                                                         |
| ------------------- | ------------------------------------------------------------- |
| `webhook-id`        | The event's `id`, the same on every try                       |
| `webhook-timestamp` | When this try was sent, in seconds                            |
| `webhook-signature` | `v1,` and the base64 HMAC-SHA256 of `{id}.{timestamp}.{body}` |

The key is the part of your secret after `whsec_`, decoded from base64. Check against the raw body, before parsing it:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

function isFromChatjar(secret, headers, rawBody) {
  const id = headers['webhook-id'];
  const timestamp = headers['webhook-timestamp'];
  const key = Buffer.from(secret.replace('whsec_', ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${rawBody}`).digest();
  const isRecent = Math.abs(Date.now() / 1000 - Number(timestamp)) < 300;

  return (
    isRecent &&
    headers['webhook-signature'].split(' ').some((signature) => {
      const received = Buffer.from(signature.replace('v1,', ''), 'base64');

      return received.length === expected.length && timingSafeEqual(received, expected);
    })
  );
}
```

### Answering

Answer with any `2xx` status within 10 seconds, and do slow work afterwards. Redirects count as a failure.

A failed event is sent again after 30 seconds, 2 minutes, 10 minutes, 1 hour and 3 hours. If none of that works and nothing else got through in the meantime, the webhook is turned off until you turn it on again.

When your server doesn't answer in time, all events for that webhook wait for a minute.

The same event can arrive twice, so remember the ids you have handled. Events can also arrive out of order: sort messages by `seq`.

The address has to use `https` and be reachable from the internet. Whoever runs the server can allow hosts in its own network, also over `http`, with `WEBHOOK_ALLOWED_HOSTS`.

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
| `errors.forbidden`                 | 403    | Someone else wrote the message you want to change   |
| `errors.messages.deleted`          | 404    | The message, or the one with this nonce, is deleted |
| `errors.messages.empty`            | 400    | The text has no visible characters                  |
| `errors.messages.too_long`         | 400    | The text is over 2000 characters                    |
| `errors.messages.unsupported_kind` | 400    | This kind can't be sent or edited like this         |
| `errors.payload_too_large`         | 413    | The image has too many bytes or pixels              |
| `errors.unsupported_media_type`    | 415    | The image isn't a PNG, JPEG, WebP or GIF            |
| `errors.common.invalid_value`      | 400    | A field is missing or wrong                         |
| `errors.common.unknown_property`   | 400    | A field isn't known                                 |
| `errors.common.invalid_json`       | 400    | The body or frame isn't valid JSON                  |
| `errors.too_many_requests`         | 429    | A limit below was reached                           |

## Limits

| What                       | Limit                         |
| -------------------------- | ----------------------------- |
| REST requests              | 300 a minute for each bot     |
| Messages and edits         | 10 in 10 seconds for each bot |
| Text                       | 2000 characters               |
| Images                     | 20 a minute for each bot      |
| Image size                 | 5 MB and 8000 pixels a side   |
| WebSocket frame            | 32 KB                         |
| Open WebSocket connections | 20 for each bot               |
| Webhooks                   | 5 for each person             |
| Bots                       | 5 for each person             |

## What can change

Within version 1, fields, message kinds and event types are only ever added. They are never removed, renamed or given another type. For your bot this means:

- Ignore fields, frames and events you don't know.
- Treat a message whose `kind` you don't know as an unsupported message. Everything except `content` keeps its shape, so you can still show who wrote it and when.
