FROM node:20-alpine

WORKDIR /app

# Install OpenSSL for Prisma Query Engine on Alpine
RUN apk add --no-cache openssl

# Install dependencies for each package separately (better layer caching)
COPY client/package*.json ./client/
COPY server/package*.json ./server/
RUN npm --prefix client ci --legacy-peer-deps && npm --prefix server ci --legacy-peer-deps

# Copy application source & config
COPY client ./client
COPY server ./server

# Generate Prisma Client, then build the Vite bundle into client/dist
RUN npm --prefix server run build && npm --prefix client run build

# Expose the API and UI port
EXPOSE 4000

# Database lives in /app/server/data (mount a volume there), outside prisma/ so
# new migrations shipped in the image are never hidden by the volume.
WORKDIR /app/server
RUN mkdir -p data
ENV DATABASE_URL=file:/app/server/data/dev.db

# Apply migrations, then start the Express server (it also serves client/dist)
CMD ["sh", "-c", "npm run db:setup && npm run start"]
