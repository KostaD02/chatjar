<h1 align="center">Chatjar</h1>

<p align="center">
  <img src="./apps/client/public/favicon.svg" alt="chatjar-logo" width="240px" height="240px"/>
  <br>
  <em>open-source live chat application.</em>
</p>

<p align="center">
  <a href="CONTRIBUTING.md">Contributing Guidelines</a>
  ·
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
- [Preview](#preview)
- [Getting started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [How to set up](#how-to-set-up)
  - [Configuration](#configuration)
  - [Reverse proxy and HTTPS](#reverse-proxy-and-https)
  - [Updating](#updating)
  - [Backups](#backups)
- [How does it work](#how-does-it-work)
- [Development](#development)
- [Usage](#usage)
  - [Bots and webhooks](#bots-and-webhooks)
- [Project architecture](#project-architecture)
- [Contributing](#contributing)
- [Issues](#issues)
- [Security and privacy](#security-and-privacy)
- [Logs](#logs)
- [To Do](#to-do)

## Introduction

Chatjar is a self-hosted live chat application.
Visitors can join right away with a random nickname, or create an account to keep their name and send private messages.
It's great for a community, a small team or as a help channel for your project.

The application is built for self-hosting, there is no official hosted instance.
You run it on your own machine and your data stays with you.

## Features

- **Incognito and accounts** - join as a guest with one click, or sign up with a username and a password
- **Channels** - one main channel that is always open, plus open and members only channels made by admins
- **Markdown** - headings, bold, italic, lists, quotes, links and code with colors and a copy button, written by hand or with a rich text editor. HTML, scripts and images are always shown as plain text
- **Images** - pick, paste or drop a PNG, JPEG, WebP or GIF, for everyone with an account. Photos are shrunk in the browser first, which also removes their location
- **Editing** - everyone can change or delete what they wrote
- **Unread markers** - kept with the account, so they match on every device
- **Private messages** - between two accounts, or between an account and a bot. Anyone can block the other side, or hide the chat until its next message
- **Moderation** - delete messages, mute or ban for a chosen time, reports from users and rate limits
- **Bots** - scoped API keys for a documented REST and WebSocket API
- **Webhooks** - signed events with retries, filtered by channel
- **Backups** - made on a schedule, with a command to restore them
- **Translations** - English, Español, Deutsch, Português (Brasil), Українська, Türkçe, Français, Polski, Русский, 简体中文, العربية, עברית, 日本語. Translations were done with AI, so grammar and wording corrections from native speakers are very welcome, feel free to open a [pull request](https://github.com/KostaD02/chatjar/pulls)
- **Light and dark theme**
- **Right to left** - the whole layout follows the language
- **Docker support**

## Preview

![Chat](./screenshots/chat-en-dark.png)

<details>
<summary><strong>More screenshots</strong></summary>
<br>

|       Join incognito or with an account       |                        Private messages                         |
| :-------------------------------------------: | :-------------------------------------------------------------: |
| ![Welcome](./screenshots/welcome-en-dark.png) | ![Private messages](./screenshots/private-messages-en-dark.png) |

|            Bots and API keys            |                    Webhooks                     |
| :-------------------------------------: | :---------------------------------------------: |
| ![Bots](./screenshots/bots-en-dark.png) | ![Webhooks](./screenshots/webhooks-en-dark.png) |

|                    Reports                    |                    Channels                     |
| :-------------------------------------------: | :---------------------------------------------: |
| ![Reports](./screenshots/reports-en-dark.png) | ![Channels](./screenshots/channels-en-dark.png) |

|                   Light theme                   |                    Account                    |
| :---------------------------------------------: | :-------------------------------------------: |
| ![Light theme](./screenshots/chat-en-light.png) | ![Account](./screenshots/account-en-dark.png) |

|             Swagger API docs              |
| :---------------------------------------: |
| ![Swagger](./screenshots/api-en-dark.png) |

|                    All API routes                    |
| :--------------------------------------------------: |
| ![All API routes](./screenshots/api-all-en-dark.png) |

</details>

## Getting started

See instructions to run Chatjar below.

### Prerequisites

- [Docker](https://www.docker.com/) with Docker Compose

That's all you need to run it.
For local development check the [Development](#development) section.

### How to set up

The application can be easily set up using Docker Compose:

```
git clone https://github.com/KostaD02/chatjar
cd chatjar
cp .env.example .env
```

Generate a key and paste it into `ENCRYPTION_KEY` in `.env`:

```
openssl rand -hex 32
```

No `openssl`? Generate it with the Node.js image instead (it gets downloaded anyway):

```
docker run --rm node:24-alpine node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Then build and start the application:

```
docker compose up -d --build --wait
```

The server creates the first admin and writes its password to the log:

```
docker compose logs server
```

That was it, you are ready to use it!
Open `http://<host-ip>:8080` in the browser, sign in as `admin` with that password and choose your own username and password.

> [!TIP]
> Set `ALLOW_GUESTS=false` in `.env` if only people with an account should get in.

> [!CAUTION]
> Keep a copy of `ENCRYPTION_KEY` somewhere safe, but not next to your backups. Messages, images and webhook secrets can't be read without it.

### Configuration

Only `ENCRYPTION_KEY` is required, everything else in `.env` has a working default.
Run `docker compose up -d` after changing something.

| Variable                    | Default  | Description                                                                                                  |
| --------------------------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| `ENCRYPTION_KEY`            | required | Encrypts messages, images and webhook secrets in the database.                                               |
| `CLIENT_PORT`               | `8080`   | Port the chat is served on.                                                                                  |
| `ALLOW_GUESTS`              | `true`   | Set to `false` to only let people with an account in.                                                        |
| `GUESTS_PER_MINUTE`         | `60`     | New guests allowed per minute, across the whole server.                                                      |
| `SIGN_UPS_PER_MINUTE`       | `20`     | New accounts allowed per minute, across the whole server.                                                    |
| `GUEST_MESSAGES_PER_MINUTE` | `300`    | Messages allowed per minute in each channel, from all guests together.                                       |
| `WEBHOOK_ALLOWED_HOSTS`     | empty    | Hosts in your private network that webhooks may call, separated by commas. Everything else there is blocked. |
| `BACKUP_INTERVAL_HOURS`     | `24`     | Time between two backups, at least 1.                                                                        |
| `BACKUPS_TO_KEEP`           | `7`      | How many backups are kept, at least 1. The oldest one goes first.                                            |

### Reverse proxy and HTTPS

The recommended way to expose Chatjar on a domain is a reverse proxy or a tunnel with HTTPS, since passwords and messages are sent through it.
The whole application is on one port, so a single rule is enough. The proxy has to:

- keep the original `Host` header, otherwise requests are refused as coming from another site
- send `X-Forwarded-Proto: https`, so cookies are only sent over HTTPS
- allow WebSockets
- allow uploads of 6 MB, otherwise larger images are refused

Caddy does all of this on its own:

```
chat.example.com {
  reverse_proxy localhost:8080
}
```

### Updating

Get the latest code, make a backup and build it again:

```
git pull
docker compose run --rm backup now
docker compose up -d --build --wait
```

### Backups

The database is saved to the `backups` folder once a day, next to `docker-compose.yml`.
Check [docs/backups.md](docs/backups.md) to make one right now or to restore one.

## How does it work

The first question might be: Who can read my messages?
Everyone who joins can read the open channels, a members only channel is for its members and admins, and private messages are for the two people in them.
Admins can't open private messages of other people. A reported private message is the only exception, and they see just that one message.

There are two ways to join:

- As an anonymous guest with a random nickname, it expires after 30 days without a visit
- With a username and a password, no email is needed

Messages are saved in MongoDB and sent to everyone over a WebSocket. Redis passes them between servers, counts who is online and keeps the rate limits.
Passwords and API keys are hashed, messages, images and webhook secrets are encrypted with your `ENCRYPTION_KEY`.

> [!CAUTION]
> This is not end-to-end encryption. Anyone who has your database and your `ENCRYPTION_KEY` can read all messages, private ones included.

## Development

You will need [Node.js](https://nodejs.org/) 24, [pnpm](https://pnpm.io/) 12 and [Docker](https://www.docker.com/).

First we need to clone the repository and install packages:

```
git clone https://github.com/KostaD02/chatjar
cd chatjar
pnpm install
```

Then start the database containers:

```
pnpm db:up
```

> [!NOTE]
> No `.env` is needed, the defaults match `docker-compose.dev.yml`.

After that, run the following script in the terminal:

```
pnpm start
```

It serves both applications: client on [http://localhost:4200](http://localhost:4200) and server on [http://localhost:3000/api](http://localhost:3000/api).
Swagger is available at [http://localhost:3000/api/swagger](http://localhost:3000/api/swagger).
The password of the first admin is in the output of the server.

Check the [contributing page](CONTRIBUTING.md) for more scripts.

## Usage

Just open the browser and type `ip:port` of the machine running Chatjar (port `8080` by default).
Admins have one more page for users, channels, reports and bans.

Forgot a password? There is no email, so an admin creates a reset link on the same page.

### Bots and webhooks

Everyone with an account can create bots and webhooks on their account page.
The REST reference is at `/api/swagger` on your Chatjar address, and [docs/api.md](docs/api.md) explains the rest: scopes, live events, webhook signatures, errors and limits.

## Project architecture

The project is an [Nx](https://nx.dev/) monorepo.

- Server side:
  - [NestJS](https://nestjs.com/)
  - [MongoDB](https://www.mongodb.com/)
  - [Redis](https://redis.io/)
- Client side:
  - [Angular](https://angular.dev/)

Applications live in `apps/`, all real code lives in `libs/` split by scope, domain and type.
Check the [contributing page](CONTRIBUTING.md) for the full structure.

## Contributing

I will add new features when I have time, but you don't have to wait, feel free to add them yourself! Fork the project and submit [pull requests](https://github.com/KostaD02/chatjar/pulls).
Check more details at the [contributing page](CONTRIBUTING.md).

## Issues

If you see any [issues](https://github.com/KostaD02/chatjar/issues), feel free to open an issue or suggest a [pull request](https://github.com/KostaD02/chatjar/pulls).

## Security and privacy

Chatjar is self-hosted, your data stays on your machine and is never sent anywhere else, except to the webhooks your users create.
Check the [security policy](SECURITY.md) and the [privacy policy](PRIVACY_POLICY.md) for details.

## Logs

When running with Docker, you can easily check what's happening in background processes by running this script:

```
docker compose logs server --follow
```

Use `client`, `backup`, `mongodb` or `redis` instead of `server` to see the others.

## To Do

Here are a few ideas that will be implemented in the future.
You can also open an issue for any of these ideas.

- Videos and files
- Password reset by email
- Chat that can be embedded in other sites
