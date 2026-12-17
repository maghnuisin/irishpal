FROM node:24-slim AS build
WORKDIR /app
RUN npm install -g pnpm@10
COPY . .
RUN pnpm install --frozen-lockfile \
 && pnpm --filter @workspace/gaeilge-companion run build \
 && pnpm --filter @workspace/api-server run build \
 && pnpm --filter @workspace/api-server deploy --prod --legacy /out

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080 STATIC_DIR=/app/public
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /app/artifacts/api-server/dist ./dist
COPY --from=build /app/artifacts/gaeilge-companion/dist/public ./public
USER node
EXPOSE 8080
CMD ["node", "--enable-source-maps", "dist/index.mjs"]
