import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const DESCRIPTION = `Bots can use the routes under **Channels** and **Messages**. Create a bot on your account page and send its key as \`Authorization: Bearer <key>\`. These routes are never removed or renamed within a version, but new fields, message kinds and event types can appear at any time, so ignore what you don't know.

All other routes are made for the Chatjar client. They need its cookies and can change with every update.

Live events are sent over a WebSocket at \`/api/ws\`, described in \`docs/api.md\`.`;

export function setupApiDocs(app: INestApplication, path: string): void {
  const config = new DocumentBuilder()
    .setTitle('Chatjar')
    .setDescription(DESCRIPTION)
    .setVersion('1')
    .addTag('Channels', 'Open to bots')
    .addTag('Messages', 'Open to bots')
    .addBearerAuth({ type: 'http', scheme: 'bearer' })
    .addCookieAuth('chatjar_session')
    .build();

  SwaggerModule.setup(
    path,
    app,
    () =>
      SwaggerModule.createDocument(app, config, { autoTagControllers: false }),
    { jsonDocumentUrl: `${path}/json`, customSiteTitle: 'Chatjar API' },
  );
}
