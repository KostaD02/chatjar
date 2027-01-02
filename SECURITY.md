# Security Policy

Chatjar is a self-hosted application, so most of the security depends on how you host it.
This document explains what the application does to protect your data and what is expected from you.

## Supported versions

Only the latest version on `main` is supported.
If you found a vulnerability in an older version, please check if it still exists in the latest one before reporting.

## Reporting a vulnerability

If you find a vulnerability, please report it privately via [GitHub security advisories](https://github.com/KostaD02/chatjar/security/advisories/new).
Please don't open a public issue for anything that could put other users at risk.

This project is maintained in free time, so there is no guaranteed response time, but reports are taken seriously and will be answered as soon as possible.

## How your data is protected

- Passwords are hashed with scrypt and never stored in plain text.
- Sessions, guest cookies, password reset links and API keys are only stored as SHA-256 hashes.
- Messages and images, their copies in reports, waiting webhook events and webhook secrets are encrypted with AES-256-GCM using your `ENCRYPTION_KEY`.
- Cookies are `httpOnly` and `sameSite: strict`, and `secure` when the page is opened over HTTPS.
- Requests from other sites are refused.
- HTML in messages is never rendered, it is shown as plain text.
- Only PNG, JPEG, WebP and GIF images are accepted. The server checks the file itself, not its name.
- Webhooks can't call addresses in your private network, unless you allow them with `WEBHOOK_ALLOWED_HOSTS`.
- Sign-in attempts, sign-ups, new guests and messages are rate limited.
- Admins can't open private messages of other people, they only see a message that was reported to them.

## Hosting recommendations

- Generate your own `ENCRYPTION_KEY` with `openssl rand -hex 32` and never reuse or commit it.
- Put the application behind HTTPS, check [Reverse proxy and HTTPS](README.md#reverse-proxy-and-https) for what the proxy has to do. Passwords are sent during sign-in.
- Don't expose MongoDB or Redis to the internet, they should only be reachable by the server. The compose file doesn't open their ports.
- Sign in as the first admin right after the setup and replace the generated password.
- Keep `ENCRYPTION_KEY` away from your backups, together they reveal every message.
- Treat [backups](docs/backups.md) like the database itself.
- Keep the application updated.

> [!CAUTION]
> This is not end-to-end encryption. Anyone who has your database and your `ENCRYPTION_KEY` can read all messages, private ones included.
> Names, channels, times and the reasons of reports are not encrypted.
