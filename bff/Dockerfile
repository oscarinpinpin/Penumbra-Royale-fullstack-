# Contexto de build: la carpeta penumbra/ (para acceder a bff/ y frontend/).
# Etapa 1: build del frontend React (Vite).
FROM node:20-alpine AS frontend
WORKDIR /fe
COPY frontend/package*.json ./
RUN npm ci || npm install
COPY frontend/ ./
RUN npm run build

# Etapa 2: BFF (Node) que además sirve el SPA construido.
FROM node:20-alpine
WORKDIR /app
COPY bff/package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY bff/ ./
COPY --from=frontend /fe/dist ./public
ENV STATIC_DIR=/app/public
EXPOSE 8080
CMD ["node", "src/index.js"]
