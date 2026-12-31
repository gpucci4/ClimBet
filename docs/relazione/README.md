# Relazione finale

- `relazione.md` — il testo (si modifica qui); `architettura.svg` — il diagramma; `stile.css` — l'impaginazione.
- `relazione.pdf` — il PDF da consegnare, generato dal Markdown.

Per rigenerare il PDF dopo una modifica (serve solo Docker):

```bash
docker build -t climbet-relazione - <<'EOF2'
FROM python:3.12-slim
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends libpango-1.0-0 libpangoft2-1.0-0 fonts-dejavu fonts-liberation
RUN pip install -q weasyprint markdown
EOF2
docker run --rm -v "$PWD/docs/relazione":/r -w /r climbet-relazione python build.py
```
