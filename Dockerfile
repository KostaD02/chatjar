FROM node:24-alpine AS build
ENV HUSKY=0 NX_DAEMON=false NX_NO_CLOUD=true CI=true
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

COPY . .
RUN pnpm install --offline --frozen-lockfile
RUN pnpm exec nx run-many -t build -p client server
RUN cd dist/apps/server && pnpm install --prod --frozen-lockfile

FROM node:24-alpine AS server
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/dist/apps/server ./

USER node

EXPOSE 3000

CMD ["node", "main.js"]

FROM nginxinc/nginx-unprivileged:1-alpine AS client

COPY apps/client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/apps/client/browser /usr/share/nginx/html

EXPOSE 8080
