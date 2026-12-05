FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --prod --frozen-lockfile
COPY src ./src
COPY public ./public
RUN install -d -o node -g node -m 0700 /data
USER node
ENV HOST=0.0.0.0 PORT=4173 MERIDIAN_REQUIRE_AUTH=1 DEMO_LEDGER_PATH=/data/ledger.json CRS_PATH=/data/crs
EXPOSE 4173
CMD ["node", "src/server/start.mjs"]
