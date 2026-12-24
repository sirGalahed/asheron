# Сервер «Ашерона» в контейнере: Render, Fly.io, Northflank, любой VPS.
# Слои — от редко меняющихся к частым: при правке кода пересобирается только последний.
FROM node:22-alpine
WORKDIR /app
COPY server/package*.json ./server/
RUN cd server && npm install --omit=dev
COPY dist/music ./dist/music
COPY dist/sfx ./dist/sfx
COPY dist/img ./dist/img
COPY dist/a ./dist/a
COPY server ./server
COPY dist ./dist
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server/server.js"]
