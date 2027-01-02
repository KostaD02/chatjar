# Contributing

First of all, thanks for taking the time to contribute!

## How to start

You will need [Node.js](https://nodejs.org/) 24, [pnpm](https://pnpm.io/) 12 and [Docker](https://www.docker.com/).

First we need to clone the repository:

```
git clone https://github.com/KostaD02/chatjar
```

Then install packages:

```
cd chatjar
pnpm install
```

Start MongoDB and Redis, then start both applications:

```
pnpm db:up
pnpm start
```

No `.env` is needed, the defaults match `docker-compose.dev.yml`.

Client runs on [http://localhost:4200](http://localhost:4200), server on [http://localhost:3000/api](http://localhost:3000/api), Swagger on [http://localhost:3000/api/swagger](http://localhost:3000/api/swagger).
The password of the first admin is in the output of the server.

## Useful scripts

- `pnpm start` - serve client and server together
- `pnpm start:client` / `pnpm start:server` - serve one of them
- `pnpm lint` / `pnpm lint:fix` - lint affected projects
- `pnpm test` - run all unit tests
- `pnpm format` - format everything with Prettier
- `pnpm validate:i18n` - check the translations against English
- `pnpm build` - build everything into `dist/`
- `pnpm db:up` / `pnpm db:down` - start/stop MongoDB and Redis containers

Tests run per project too, for example:

```
pnpm exec nx test client-chat-ui
```

## File structure

The project is an [Nx](https://nx.dev/) monorepo.

- `apps`
  - `client` - Angular application (bootstrap and global styles only)
  - `server` - NestJS application (bootstrap only)
  - `client-e2e` / `server-e2e` - end-to-end tests
- `libs`
  - `client/<domain>/<type>` - client code (chat, admin, i18n, ...)
  - `server/<domain>/<type>` - server code (messages, channels, webhooks, ...)
  - `infra` - types shared by both sides
- `tools`
  - `generators` - custom Nx generators
  - `scripts` - backup and validation scripts

The `<type>` describes the layer of the library:

| Type          | What it has                                                 |
| ------------- | ----------------------------------------------------------- |
| `feature`     | Pages on the client, controllers and services on the server |
| `data-access` | Communication with the API, the database or Redis           |
| `domain`      | Schemas and repositories, server only                       |
| `core`        | Logic without a framework or shared by the whole scope      |
| `ui`          | Reusable components and pipes                               |
| `util`        | Small helpers                                               |
| `types`       | Only types                                                  |

## Creating new libraries

Never create libraries by hand, always use the custom generators:

```
pnpm exec nx g @chatjar/generators:angular-library <domain> --type=<type>
pnpm exec nx g @chatjar/generators:nest-library <domain> --type=<type>
```

They scaffold the files, register the `@chatjar/*` import alias and set up linting for you.

## Commits and pull requests

The project uses [conventional commits](https://www.conventionalcommits.org/), enforced by commitlint on every commit and on PR titles in CI.

Linting runs before each commit, and lint, tests and build before each push.
On every PR, CI also checks formatting, the translations and that the Docker images build, so make sure the following pass:

```
pnpm format:check
pnpm validate:i18n
```

## Keep in mind

- In the code, the `any` type isn't used so **let's keep it that way**. If something truly can't be typed, use `SafeAny` from `@chatjar/infra` as a last resort, it exists exactly for that and keeps those places easy to find.
- New code should come with unit tests, check the neighboring `*.spec.ts` files for the style.
- Every user-facing error is an error key translated on the client. If you add a new key on the server, add its translation to `apps/client/public/i18n/*.json` and run `pnpm validate:i18n`.

### On the client

- Every component is standalone with `ChangeDetectionStrategy.OnPush` and the `cj-` selector prefix.
- Always use signals for state: `input()` / `input.required()` for inputs, `output()` for outputs, `computed` for derived values. Services expose state as readonly signals via `.asReadonly()`, never as writable signals.
- Server data goes through `rxResource` or through an RxJS pipeline that ends up in a signal.
- Don't assign observables to fields from the constructor or from other methods. Creating one as part of the field declaration is acceptable (`readonly data$ = this.api.get(...)`), reassigning it later is not.
- Keep `.subscribe()` empty and put the logic inside `pipe` operators (`tap`, `catchError`, `finalize`). Use `takeUntilDestroyed` for long-lived streams.
- Use the `inject()` function instead of constructor injection.
- Component styles use nested BEM (`&__element`, `&--modifier`) under the block selector, colors and spacing come from [@kostad/brand](https://www.npmjs.com/package/@kostad/brand).
- The layout has to work from right to left too, so use `margin-inline-start` instead of `margin-left`.

### On the server

- Never throw exceptions directly, always go through `ExceptionService.throw` with proper error keys so the client can translate them.
- Database access only happens in repositories inside the `domain` libraries, services never touch Mongoose models directly.
- Controllers stay thin: input is validated with DTOs and `class-validator`, logic lives in services.
- Every route is documented with Swagger, an end-to-end test fails when one is missing.
- Sensitive data never leaves the database unprotected: passwords and keys are hashed, messages, files and webhook secrets are encrypted and schemas hide hashes and secrets with `select: false`.
