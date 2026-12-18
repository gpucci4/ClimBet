FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
# Schemi dei contratti (build context aggiuntivo "contracts" = docs/contracts, vedi docker-compose.yml)
COPY --from=contracts mongo ./contracts/mongo
EXPOSE 3000
CMD ["node", "src/server.js"]
