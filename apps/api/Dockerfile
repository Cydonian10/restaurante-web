FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /workspace

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN pnpm install --frozen-lockfile --filter api... --filter web...
COPY apps/api apps/api
COPY apps/web apps/web
COPY packages/contracts packages/contracts
RUN pnpm --filter api build
RUN pnpm --filter web build --configuration production,docker
RUN pnpm --filter api --prod deploy --legacy /deploy

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV WEB_DIST_DIR=/app/public
WORKDIR /app
COPY --from=build --chown=node:node /deploy/node_modules ./node_modules
COPY --from=build --chown=node:node /workspace/apps/api/dist ./dist
COPY --from=build --chown=node:node /workspace/apps/web/dist/web/browser ./public
COPY --from=build --chown=node:node /workspace/apps/api/package.json ./package.json
RUN mkdir -p uploads/products && chown -R node:node uploads
USER node
EXPOSE 3000
CMD ["sh", "-c", "node dist/database/bootstrap.js && exec node dist/main.js"]
