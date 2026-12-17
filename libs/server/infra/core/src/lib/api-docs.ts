import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export const PUBLIC_API_EXTENSION = 'x-scope';

const SCHEMA_REF = /"#\/components\/schemas\/([^"]+)"/g;

const DESCRIPTION = `Everything a bot can do over HTTP. Create a bot on your account page and send its key as \`Authorization: Bearer <key>\`.

New fields, message kinds and event types can appear at any time, so ignore what you don't know. Nothing listed here is removed or renamed within a version.

Live events are sent over a WebSocket at \`/api/ws\`, described in \`docs/api.md\`.`;

function pickPublicPaths({ paths }: OpenAPIObject): OpenAPIObject['paths'] {
  return Object.fromEntries(
    Object.entries(paths)
      .map(([path, operations]) => [
        path,
        Object.fromEntries(
          Object.entries(operations).filter(
            ([, operation]) => PUBLIC_API_EXTENSION in Object(operation),
          ),
        ),
      ])
      .filter(([, operations]) => Object.keys(operations).length),
  );
}

function pickUsedSchemas(
  { components }: OpenAPIObject,
  source: unknown,
): NonNullable<OpenAPIObject['components']>['schemas'] {
  const schemas = components?.schemas ?? {};
  const names = new Set<string>();
  const collect = (value: unknown) => {
    for (const [, name] of JSON.stringify(value).matchAll(SCHEMA_REF)) {
      if (!names.has(name)) {
        names.add(name);
        collect(schemas[name]);
      }
    }
  };

  collect(source);

  return Object.fromEntries(
    Object.entries(schemas).filter(([name]) => names.has(name)),
  );
}

export function toPublicDocument(document: OpenAPIObject): OpenAPIObject {
  const paths = pickPublicPaths(document);

  return {
    ...document,
    paths,
    components: {
      ...document.components,
      schemas: pickUsedSchemas(document, paths),
    },
  };
}

export function setupApiDocs(app: INestApplication, path: string): void {
  const config = new DocumentBuilder()
    .setTitle('Chatjar')
    .setDescription(DESCRIPTION)
    .setVersion('1')
    .addBearerAuth({ type: 'http', scheme: 'bearer' })
    .build();

  SwaggerModule.setup(
    path,
    app,
    () => toPublicDocument(SwaggerModule.createDocument(app, config)),
    { jsonDocumentUrl: `${path}/json`, customSiteTitle: 'Chatjar API' },
  );
}
