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

# Start the Express server (it also serves client/dist)
WORKDIR /app/server
CMD ["npm", "run", "start"]
