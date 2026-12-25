# Stage 1: Build React + Vite frontend
FROM node:24-slim AS frontend-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Production Node.js API + static frontend
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001

COPY package*.json ./
COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

COPY server/ ./server/
COPY --from=frontend-builder /app/client/dist ./client/dist

EXPOSE 3001
CMD ["node", "server/index.js"]
