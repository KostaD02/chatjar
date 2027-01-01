<h1 align="center">Chatjar</h1>

<p align="center">
  <img src="./apps/client/public/favicon.svg" alt="chatjar-logo" width="160px" height="160px"/>
  <br>
  <em>self-hosted live chat.</em>
</p>

<p align="center">
  <a href="docs/api.md">API</a>
  ·
  <a href="https://github.com/KostaD02/chatjar/issues">Submit an Issue</a>
  <br>
</p>

<p align="center">
  <a href="https://github.com/KostaD02/chatjar/actions/workflows/ci.yml"><img src="https://github.com/KostaD02/chatjar/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
</p>

<h2>Table of contents</h2>

- [Introduction](#introduction)
- [Features](#features)
- [Getting started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [How to set up](#how-to-set-up)
  - [Configuration](#configuration)
  - [Reverse proxy and HTTPS](#reverse-proxy-and-https)
  - [Updating](#updating)
- [Backups](#backups)
- [Bots and webhooks](#bots-and-webhooks)
- [Development](#development)
- [Project architecture](#project-architecture)
- [To Do](#to-do)

## Introduction

Chatjar is a live chat that you run on your own machine.
Visitors can join right away with a random nickname, or create an account to keep their name and send private messages.

## Features

- **Incognito and accounts** - join as a guest with one click, or sign up with a username and a password
- **Channels** - one main channel that is always open, plus open and members only channels made by admins
- **Markdown** - headings, bold, italic, lists, quotes, code and links, written by hand or with a rich text editor. HTML, scripts and images are always shown as plain text
- **Unread markers** - kept with the account, so they match on every device
- **Private messages** - between two accounts, or between an account and a bot. Anyone can block the other side, or hide the chat until its next message
- **Moderation** - delete messages, mute or ban for a chosen time, reports from users and rate limits
- **Bots** - scoped API keys for a documented REST and WebSocket API
- **Webhooks** - signed events with retries, filtered by channel
- **Backups** - made on a schedule, with a command to restore them
- **Translations** - English, Español, Deutsch, Português (Brasil), Українська, Türkçe, Français, Polski, Русский, 简体中文. Translations were done with AI, so grammar and wording corrections from native speakers are very welcome, feel free to open a [pull request](https://github.com/KostaD02/chatjar/pulls)
- **Light and dark theme**

Admins can't read private messages of other people. A reported private message is the only exception, and they see just that one message.

## Getting started

### Prerequisites

- [Docker](https://www.docker.com/) with Docker Compose

### How to set up

Get the code and create your settings:

```
git clone https://github.com/KostaD02/chatjar
cd chatjar
cp .env.example .env
```

Generate a key and paste it into `ENCRYPTION_KEY` in `.env`:

```
openssl rand -hex 32
```

Then build and start everything:

```
docker compose up -d --build --wait
```

The log has a password for the first admin:

```
docker compose logs server
```

Open `http://<host-ip>:8080`, sign in with it and choose your own username and password.

> [!CAUTION]
> Keep a copy of `ENCRYPTION_KEY` somewhere safe, but not next to your backups. Webhook secrets can't be read without it.

### Configuration

These values in `.env` are used with Docker. Run `docker compose up -d` after changing them.

| Variable                    | Default  | Description                                                                                                  |
| --------------------------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| `ENCRYPTION_KEY`            | required | Encrypts webhook secrets in the database.                                                                    |
| `CLIENT_PORT`               | `8080`   | Port the chat is served on.                                                                                  |
| `ALLOW_GUESTS`              | `true`   | Set to `false` to only let people with an account in.                                                        |
| `GUESTS_PER_MINUTE`         | `60`     | New guests allowed per minute, across the whole server.                                                      |
| `SIGN_UPS_PER_MINUTE`       | `20`     | New accounts allowed per minute, across the whole server.                                                    |
| `GUEST_MESSAGES_PER_MINUTE` | `300`    | Messages allowed per minute in each channel, from all guests together.                                       |
| `WEBHOOK_ALLOWED_HOSTS`     | empty    | Hosts in your private network that webhooks may call, separated by commas. Everything else there is blocked. |
| `BACKUP_INTERVAL_HOURS`     | `24`     | Time between two backups, at least 1.                                                                        |
| `BACKUPS_TO_KEEP`           | `7`      | How many backups are kept, at least 1. The oldest one goes first.                                            |

### Reverse proxy and HTTPS

Passwords and messages should travel over HTTPS, so put Chatjar behind a reverse proxy or a tunnel when others can reach it.
The whole application is on one port, so a single rule is enough. The proxy has to:

- keep the original `Host` header, otherwise requests are refused as coming from another site
- send `X-Forwarded-Proto: https`, so cookies are only sent over HTTPS
- allow WebSockets

Caddy does all of this on its own:

```
chat.example.com {
  reverse_proxy localhost:8080
}
```

### Updating

```
git pull
docker compose run --rm backup now
docker compose up -d --build --wait
```

## Backups

Backups are saved to the `backups` folder next to `docker-compose.yml`. Copy them to another machine too, since they are gone when this disk is.
They include private messages and password hashes, so treat them like the database itself.

Make one right now:

```
docker compose run --rm backup now
```

Restore one, or leave out the name to see what you have:

```
docker compose stop server
docker compose run --rm backup restore chatjar-2026-12-17T08-41-57Z.archive.gz
docker compose start server
```

The current state is saved first as `before-restore-…`, these files are never deleted on their own.
Webhook events that were waiting when the backup was made aren't sent again.

When backups stop working, `docker compose ps` shows the `backup` service as unhealthy and its log has the reason.

## Bots and webhooks

Everyone with an account can create bots and webhooks on their account page.
The REST reference is at `/api/swagger` on your Chatjar address, and [docs/api.md](docs/api.md) explains the rest: scopes, live events, webhook signatures, errors and limits.

## Development

You will need [Node.js](https://nodejs.org/) 24, [pnpm](https://pnpm.io/) 12 and [Docker](https://www.docker.com/).

```
git clone https://github.com/KostaD02/chatjar
cd chatjar
pnpm install
pnpm db:up
pnpm start
```

The client runs on [http://localhost:4200](http://localhost:4200) and passes `/api` on to the server on port 3000.
No `.env` is needed, the defaults match `docker-compose.dev.yml`.

- `pnpm lint` / `pnpm lint:fix` - lint affected projects
- `pnpm test` - run all unit tests
- `pnpm build` - build everything into `dist/`
- `pnpm format` - format everything with Prettier
- `pnpm validate:i18n` - check the translations against English
- `pnpm db:up` / `pnpm db:down` - start/stop MongoDB and Redis containers

Linting runs before each commit, and lint, tests and build before each push.
On GitHub, CI also checks formatting, the translations and that the Docker images build.

## Project architecture

The project is an [Nx](https://nx.dev/) monorepo with [NestJS](https://nestjs.com/), [MongoDB](https://www.mongodb.com/) and [Redis](https://redis.io/) on the server side and [Angular](https://angular.dev/) on the client side.

- `apps` - `client` and `server`, only what is needed to start them
- `libs/<scope>/<domain>/<type>` - all real code, where the scope is `client` or `server`
- `libs/infra` - types shared by both sides
- `tools/generators` - creates new libraries

| Type          | What it has                                                 |
| ------------- | ----------------------------------------------------------- |
| `feature`     | Pages on the client, controllers and services on the server |
| `data-access` | Communication with the API, the database or Redis           |
| `domain`      | Schemas and repositories, server only                       |
| `core`        | Logic without a framework or shared by the whole scope      |
| `ui`          | Reusable components and pipes                               |
| `util`        | Small helpers                                               |
| `types`       | Only types                                                  |

Create libraries with the generators instead of by hand:

```
pnpm exec nx g @chatjar/generators:angular-library <domain> --type=<type>
pnpm exec nx g @chatjar/generators:nest-library <domain> --type=<type>
```

## To Do

- Images, videos and files
- Password reset by email
- Chat that can be embedded in other sites
