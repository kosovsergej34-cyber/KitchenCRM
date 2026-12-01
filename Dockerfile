# Backend build stage
FROM node:22-alpine AS backend-build
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci
COPY backend/ .
RUN npx prisma generate && npm run build

# Backend production
FROM node:22-alpine AS backend
WORKDIR /app
ENV NODE_ENV=production
COPY --from=backend-build /app/node_modules ./node_modules
COPY --from=backend-build /app/dist ./dist
COPY --from=backend-build /app/src ./src
COPY --from=backend-build /app/prisma ./prisma
# Шрифты для PDF-генерации (кириллица)
COPY --from=backend-build /app/assets ./assets
COPY --from=backend-build /app/prisma.config.ts ./
COPY --from=backend-build /app/package.json ./
EXPOSE 4000
# Миграции (безопасные, версионные) + запуск
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]

# Frontend build stage
FROM node:22-alpine AS frontend-build
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

# Frontend production (nginx)
FROM nginx:1.27-alpine AS frontend
COPY --from=frontend-build /app/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
