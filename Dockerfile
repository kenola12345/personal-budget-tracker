FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY backend/prisma backend/prisma
COPY backend/prisma.config.ts backend/
# prisma generate (postinstall) only needs a URL to exist; nothing connects at build time.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
# Apply pending migrations, then start the API (it also serves frontend/dist).
CMD ["sh", "-c", "cd backend && npx prisma migrate deploy && npx tsx src/server.ts"]
