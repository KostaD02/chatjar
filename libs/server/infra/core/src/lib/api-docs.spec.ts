import { OpenAPIObject } from '@nestjs/swagger';

import { toPublicDocument } from './api-docs';

const refTo = (name: string) => ({
  200: {
    description: '',
    content: {
      'application/json': { schema: { $ref: `#/components/schemas/${name}` } },
    },
  },
});

const DOCUMENT: OpenAPIObject = {
  openapi: '3.0.0',
  info: { title: 'Chatjar', version: '1' },
  paths: {
    '/api/channels': {
      get: Object.assign(
        { responses: refTo('Page') },
        { 'x-scope': 'channels:read' },
      ),
      post: { responses: refTo('Secret') },
    },
    '/api/admin/users': { get: { responses: refTo('Secret') } },
  },
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
    schemas: {
      Page: { properties: { item: { $ref: '#/components/schemas/Item' } } },
      Item: { properties: { next: { $ref: '#/components/schemas/Page' } } },
      Secret: { type: 'object' },
    },
  },
};

describe('toPublicDocument', () => {
  it('only keeps routes that are open to bots', () => {
    const { paths } = toPublicDocument(DOCUMENT);

    expect(Object.keys(paths)).toEqual(['/api/channels']);
    expect(Object.keys(paths['/api/channels'])).toEqual(['get']);
  });

  it('only keeps the schemas those routes use', () => {
    const { components } = toPublicDocument(DOCUMENT);

    expect(Object.keys(components?.schemas ?? {})).toEqual(['Page', 'Item']);
    expect(components?.securitySchemes).toBeDefined();
  });
});
