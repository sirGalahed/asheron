# Сервер «Ашерона» в контейнере: подходит для Fly.io, Railway, любой VPS.
FROM node:20-alpine
WORKDIR /app
COPY dist ./dist
COPY server ./server
RUN cd server && npm install --omit=dev
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server/server.js"]
