"""Comprueba las tablas 1, 16 y 17 del TFM a partir de MMASH v1.0.0.

Descarga MMASH.zip desde https://physionet.org/files/mmash/1.0.0/MMASH.zip
y ejecuta: python verificar_mmash.py MMASH.zip

Fuente de datos: Rossi et al. (2020), doi:10.13026/cerq-fc86.
Fuente de las tablas: Miguel Cubero Gómez (2024), UVa, hdl:10324/73993.
El programa utiliza únicamente la biblioteca estándar y emite datos agregados.
"""

import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
from statistics import mean, median, quantiles, stdev
from zipfile import ZipFile


SHA256_MMASH_1_0_0 = "ef91ee1b36b5849a6366b1918de82686ab278915d33c7f62133f07f741f70726"


def read_column(archive, filename, column):
    values = []
    for subject in range(1, 23):
        path = f"DataPaper/user_{subject}/{filename}"
        with archive.open(path) as stream, io.TextIOWrapper(stream, encoding="utf-8-sig") as text:
            row, = csv.DictReader(text)
            values.append(float(row[column]))
    return values


def summarize(values):
    # La interpolación inclusiva coincide con quantile(type=7) en R.
    q1, _, q3 = quantiles(values, n=4, method="inclusive")
    return {
        "n": len(values),
        "media": round(mean(values), 4),
        "desviacion_muestral": round(stdev(values), 4),
        "minimo": min(values),
        "p25": q1,
        "mediana": median(values),
        "p75": q3,
        "maximo": max(values),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archivo", type=Path, help="MMASH.zip, versión 1.0.0 de PhysioNet")
    args = parser.parse_args()
    digest = hashlib.sha256()
    with args.archivo.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != SHA256_MMASH_1_0_0:
        parser.error("La suma SHA-256 difiere de la publicada para MMASH.zip v1.0.0.")

    with ZipFile(args.archivo) as archive:
        meq = read_column(archive, "questionnaire.csv", "MEQ")
        ages = read_column(archive, "user_info.csv", "Age")
    result = {
        "tabla_16_MEQ": summarize(meq),
        "tabla_17_grupos_MEQ": {
            "noche_hasta_41": sum(score <= 41 for score in meq),
            "intermedio_42_a_58": sum(42 <= score <= 58 for score in meq),
            "manana_desde_59": sum(score >= 59 for score in meq),
        },
        "tabla_1_edad_archivada": summarize(ages),
        "sensibilidad_edad_positiva": summarize([age for age in ages if age > 0]),
    }
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
