FROM node:22-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
FROM node:22-slim
WORKDIR /srv
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node /src/.next/standalone ./
COPY --from=build --chown=node /src/.next/static ./.next/static
COPY --from=build --chown=node /src/public ./public
USER node
EXPOSE 3000
# Needs DATABASE_URL, APP_SECRET and APP_URL. See .env.example.
CMD ["node", "server.js"]
