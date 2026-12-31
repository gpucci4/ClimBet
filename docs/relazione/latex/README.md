# Relazione in LaTeX

- `main.tex` — preambolo, copertina e indice; `corpo.tex` — i capitoli e la bibliografia (`thebibliography`, citazioni con `\cite`).
- `architettura.pdf` — il diagramma; `relazione-latex.pdf` — il risultato compilato.
- Va bene anche su Overleaf: caricate i tre file `.tex`/`.pdf` e scegliete **LuaLaTeX** (o XeLaTeX) come compilatore.

Compilare in locale con Docker (due passaggi, per indice e riferimenti):

```bash
cd docs/relazione/latex
docker run --rm --entrypoint sh -v "$PWD":/data -w /data pandoc/latex:3.5 -c "lualatex main.tex && lualatex main.tex"
```

Il testo nasce da `../relazione.md` (31 dic 2026); da qui in poi le modifiche vanno fatte nel `.tex`.
