FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
# Schemi dei contratti (build context aggiuntivo "contracts" = docs/contracts, vedi docker-compose.yml)
COPY --from=contracts mongo ./contracts/mongo
# Spiegazioni delle risposte (build context aggiuntivo "spiegazioni" = docs/spiegazioni), unite alle domande dal seed
COPY --from=spiegazioni *.json ./spiegazioni/
EXPOSE 3000
CMD ["node", "src/server.js"]
