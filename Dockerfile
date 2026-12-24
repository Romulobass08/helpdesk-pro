FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --include=dev
COPY . .
RUN chown -R node:node /app
USER node
CMD ["npm", "run", "dev:api"]
