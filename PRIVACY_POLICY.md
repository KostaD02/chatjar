# Privacy Policy

Chatjar is a self-hosted application.
There is no telemetry, no analytics and no data collection of any kind.
Everything the application stores lives in the MongoDB database of the person who hosts it.

## What is stored

For an account:

- Username and password as a scrypt hash, there is no email
- Sign-in sessions as hashes, until you sign out or 30 days without a visit
- How far you have read in each channel, and the private chats you opened, hid or blocked

For a guest:

- Random nickname and a hash of the cookie, until you leave or 30 days without a visit

For everyone who uses the chat:

- Messages with the name of the author and the time they were sent or edited
- Images people send. The browser removes the location and other details of a photo before it is uploaded, except for GIFs and images sent by bots
- Reports with a copy of the message and its image, who reported it and why
- Mutes and bans, until they end

For bots and webhooks:

- Name, permissions and last use of a bot, and its API key as a hash
- Address, events and encrypted secret of a webhook, and the encrypted events that are waiting to be sent

You can review exactly what is stored by checking the `*.schema.ts` files in the `domain` libraries, for example [users](./libs/server/identity/domain/src/lib/user.schema.ts), [guests](./libs/server/identity/domain/src/lib/guest.schema.ts) and [messages](./libs/server/messages/domain/src/lib/message.schema.ts).

IP addresses are not stored in the database. The web server in front of the chat writes them to its own log together with each request, like most web servers do.

## Who can read your messages

- Open channels: everyone who joins
- Members only channels: their members and the admins
- Private messages: the two people in them. Admins only see a private message when one of them reports it

Messages and images are encrypted in the database and in the backups, but not end-to-end. The person who hosts Chatjar has the key, so they can read all of them.
Names, channels, times and the reasons of reports are not encrypted.

## Who your data is shared with

Nobody, except for the bots and webhooks that people create.
They get only what their owner or the bot can see, and that includes private messages with them.
A webhook sends it to the address its owner chose.

## Browser storage

The client stores in your browser:

- `httpOnly` cookie for the session or the guest nickname
- Theme, language and the chosen editor in local storage
- How far you have read as a guest in local storage

## Deleting your data

- Deleting a message removes its text and image from the database right away. A copy stays in a report until an admin resolves it, and in older backups until they are deleted.
- Leaving as a guest deletes your nickname, your messages stay.
- Deleting a bot or a webhook deletes its key or secret.
- There is no button to delete an account yet, ask the person who hosts Chatjar.
- If you are that person, you own the database and can always drop it entirely.

## Changes

This policy may change as the application evolves, any change will be visible in the repository history.
