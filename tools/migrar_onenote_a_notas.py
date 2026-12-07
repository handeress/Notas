#!/usr/bin/env python3
"""Convierte un .onepkg de OneNote en respaldo JSON de Notas (uso local).
Instalar con pip: onenote-tool, markdownify. Linux/macOS: cabextract.
Mantener siempre una copia del archivo original para revisar pérdidas.
"""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import uuid
from markdownify import markdownify
from onenote_tool import convert_onepkg

def timestamp():
    return datetime.now(timezone.utc).isoformat().replace("+00:00","Z")

def convertir(origen, destino):
    result=convert_onepkg(str(origen))
    notes=[]
    for section in result.sections:
        for number,page in enumerate(section.pages,1):
            body=[]
            for block in page.blocks:
                kind=block.get("kind")
                if kind=="text":
                    text=re.sub(r"\n{3,}","\n\n",markdownify(block.get("html","")).strip())
                    if text:body.append(text)
                elif kind=="image":
                    body.append("[Imagen: conservar el archivo original de OneNote]")
                else:
                    body.append("[Elemento no convertido: "+str(kind)+"]")
            title=(page.title or "").strip() or "Sin título "+str(number)
            notes.append({
                "id":str(uuid.uuid4()),"title":title[:220],"body":"\n\n".join(body),
                "folder":("OneNote · "+section.name)[:80],"tags":["OneNote"],
                "createdAt":timestamp(),"updatedAt":timestamp(),"pinned":False,"deleted":False
            })
    destino.write_text(json.dumps({"format":"NotasBackupV1","date":timestamp(),"notes":notes},ensure_ascii=False,indent=2),encoding="utf-8")
    print(len(notes),"páginas exportadas", "reporte de incidencias:", result.report.failed)
    print("Comparar títulos e imágenes con el respaldo original antes de borrar OneNote.")

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("origen",type=Path)
    cli.add_argument("-o","--output",type=Path,default=Path("Notas_OneNote.json"))
    x=cli.parse_args()
    convertir(x.origen,x.output)
