# 1) build dei file statici con Vite
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
# npm salta in silenzio le dipendenze opzionali che non riesce a scaricare (es. un intoppo di rete): se manca il
# pezzo nativo di rolldown (bundler di Vite) la build fallisce dopo. Controlliamo che si carichi e riproviamo.
RUN for i in 1 2 3; do \
      npm ci && node --input-type=module -e "await import('rolldown')" && exit 0; \
      echo "rolldown senza binding nativo, nuovo tentativo ($i)"; rm -rf node_modules; \
    done; exit 1
COPY . .
# false = API vere (default); true = finto backend (src/api/mock.js)
ARG VITE_USE_MOCK=false
ENV VITE_USE_MOCK=$VITE_USE_MOCK
RUN npm run build

# 2) nginx serve i file e inoltra /api al backend
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
