FROM node:22-slim

WORKDIR /app

# Install dependencies cleanly (fallback to npm install when package-lock.json is absent)
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi

# Copy application source
COPY . .

# Build frontend Vite production bundle into /app/dist
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npm", "start"]
