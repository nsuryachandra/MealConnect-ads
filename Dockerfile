# Stage 1: Build React + Vite production bundle
FROM node:20-bookworm-slim AS frontend-builder

WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# Stage 2: Compile C++17 server + serve unified MealConnect application (API + SPA + SQLite)
FROM debian:bookworm-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    g++ \
    libsqlite3-dev \
    libsodium-dev \
    libsqlite3-0 \
    libsodium23 \
    ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend

COPY backend/database.h backend/database.cpp backend/mealconnect.h backend/mealconnect.cpp backend/main.cpp ./
COPY backend/third_party ./third_party
COPY backend/data ./data
RUN mkdir -p uploads \
 && g++ -O2 -std=c++17 -pthread -Ithird_party main.cpp mealconnect.cpp database.cpp -o mealconnect -lsqlite3 -lsodium -lpthread \
 && apt-get purge -y --auto-remove g++ libsqlite3-dev libsodium-dev \
 && rm -rf /var/lib/apt/lists/*

COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

ENV PORT=8080 \
    MC_DB_PATH=data/mealconnect.db \
    MC_UPLOAD_DIR=uploads \
    MC_DIST_DIR=/app/frontend/dist

EXPOSE 8080

CMD ["./mealconnect"]
