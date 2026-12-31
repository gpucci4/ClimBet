"""Relazione: Markdown -> HTML -> PDF (weasyprint). Uso: vedi README in questa cartella."""
import pathlib, markdown, weasyprint

qui = pathlib.Path(__file__).parent
md = (qui / "relazione.md").read_text(encoding="utf-8")
corpo = markdown.markdown(md, extensions=["tables", "fenced_code", "sane_lists"])
html = f"""<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>ClimBetter — Relazione finale</title>
<link rel="stylesheet" href="stile.css"></head><body>{corpo}</body></html>"""
weasyprint.HTML(string=html, base_url=str(qui)).write_pdf(qui / "relazione.pdf")
print("ok:", qui / "relazione.pdf")
