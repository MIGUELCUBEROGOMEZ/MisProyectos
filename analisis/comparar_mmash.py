"""Compara cosinor y FMM monocomponente para la frecuencia cardiaca de MMASH.

Datos: https://physionet.org/content/mmash/1.0.0/ (Rossi et al., 2020).
Ejecuta: python comparar_mmash.py MMASH.zip
Pruebas numéricas: python comparar_mmash.py --self-test
Requiere Python 3.9 o posterior. La salida contiene solo agregados.
"""

import argparse
import csv
import hashlib
import io
import json
import math
from pathlib import Path
from statistics import mean, median
from typing import NamedTuple
from zipfile import ZipFile


SHA256_MMASH_1_0_0 = "ef91ee1b36b5849a6366b1918de82686ab278915d33c7f62133f07f741f70726"
PARTICIPANTS = 22
DAY_SECONDS = 24 * 60 * 60
START_SECOND = 9 * 60 * 60
BIN_SECONDS = 15 * 60
BIN_COUNT = DAY_SECONDS // BIN_SECONDS
BLOCKS = ("09:00–15:00", "15:00–21:00", "21:00–03:00", "03:00–09:00")
BLOCK_BINS = BIN_COUNT // len(BLOCKS)
MIN_SECONDS = BIN_SECONDS // 2
MIN_BINS = BLOCK_BINS // 2
ALPHA_COUNT = 48
OMEGA_PERCENT = range(10, 100, 5)


class Basis(NamedTuple):
    omega: float
    terms: tuple[tuple[float, float], ...]


class Fit(NamedTuple):
    basis: Basis
    intercept: float
    cosine: float
    sine: float
    explained_sum: float


def absolute_second(day, clock):
    # La recodificación -29 → 2 se utiliza también en los scripts R del TFM.
    day = 2 if day == "-29" else int(day)
    hour, minute, second = map(int, clock.split(":"))
    if day not in (1, 2) or not (0 <= hour < 24 and 0 <= minute < 60 and 0 <= second < 60):
        raise ValueError("Código de día u hora fuera de rango.")
    return (day - 1) * DAY_SECONDS + 3600 * hour + 60 * minute + second


def read_blocks(archive, member):
    totals = [0.0] * BIN_COUNT
    counts = [0] * BIN_COUNT
    previous_second = -1
    corrected = 0
    with archive.open(member) as raw, io.TextIOWrapper(raw, encoding="utf-8-sig") as stream:
        for row in csv.DictReader(stream):
            second = absolute_second(row["day"], row["time"])
            if second <= previous_second:
                raise ValueError("Se esperaba una secuencia de segundos única y creciente.")
            previous_second = second
            corrected += row["day"] == "-29"
            index = (second - START_SECOND) // BIN_SECONDS
            if not 0 <= index < BIN_COUNT:
                continue
            try:
                hr = float(row["HR"])
            except (TypeError, ValueError):
                continue
            if math.isfinite(hr) and hr > 0:
                totals[index] += hr
                counts[index] += 1

    blocks = tuple(
        tuple(
            (index, totals[index] / counts[index])
            for index in range(start, start + BLOCK_BINS)
            if counts[index] >= MIN_SECONDS
        )
        for start in range(0, BIN_COUNT, BLOCK_BINS)
    )
    return blocks, corrected


# El tiempo de cada observación es el punto medio de su intervalo de reloj.
ANGLES = tuple(math.tau * (index + 0.5) / BIN_COUNT for index in range(BIN_COUNT))


def design_grid():
    # Con ω = 1 cualquier α da el mismo espacio lineal. Se incluye una sola vez.
    cosinor = Basis(1.0, tuple((math.cos(t), math.sin(t)) for t in ANGLES))
    designs = [cosinor]
    for alpha_index in range(ALPHA_COUNT):
        alpha = math.tau * alpha_index / ALPHA_COUNT
        halves = [(math.sin((t - alpha) / 2), math.cos((t - alpha) / 2)) for t in ANGLES]
        for percent in OMEGA_PERCENT:
            omega = percent / 100
            phases = [2 * math.atan2(omega * sine, cosine) for sine, cosine in halves]
            designs.append(Basis(omega, tuple((math.cos(p), math.sin(p)) for p in phases)))
    return designs


def fit_basis(basis, centered, average):
    # Ajuste lineal de M + B cos(η) + C sin(η) mediante los productos centrados.
    sum_c = sum_s = sum_cc = sum_ss = sum_cs = sum_yc = sum_ys = 0.0
    for index, y in centered:
        c, s = basis.terms[index]
        sum_c += c
        sum_s += s
        sum_cc += c * c
        sum_ss += s * s
        sum_cs += c * s
        sum_yc += y * c
        sum_ys += y * s

    n = len(centered)
    cc = sum_cc - sum_c * sum_c / n
    ss = sum_ss - sum_s * sum_s / n
    cs = sum_cs - sum_c * sum_s / n
    determinant = cc * ss - cs * cs
    b = (sum_yc * ss - sum_ys * cs) / determinant
    c = (sum_ys * cc - sum_yc * cs) / determinant
    intercept = average - (b * sum_c + c * sum_s) / n
    return Fit(basis, intercept, b, c, b * sum_yc + c * sum_ys)


def fit_models(observations, designs):
    average = math.fsum(y for _, y in observations) / len(observations)
    centered = [(index, y - average) for index, y in observations]
    cosinor = fit_basis(designs[0], centered, average)
    fmm = cosinor
    for design in designs[1:]:
        candidate = fit_basis(design, centered, average)
        # Maximizar la suma explicada equivale a minimizar la suma residual.
        if candidate.explained_sum > fmm.explained_sum + 1e-10:
            fmm = candidate
    return cosinor, fmm


def squared_error(fit, observations):
    residuals = []
    for index, y in observations:
        cosine, sine = fit.basis.terms[index]
        prediction = fit.intercept + fit.cosine * cosine + fit.sine * sine
        residuals.append((prediction - y) ** 2)
    return math.fsum(residuals)


def split_block(blocks, held_out):
    train = tuple(point for index, block in enumerate(blocks) if index != held_out for point in block)
    return train, blocks[held_out]


def evaluate(blocks, designs):
    observed = tuple(point for block in blocks for point in block)
    fit_errors = tuple(squared_error(fit, observed) for fit in fit_models(observed, designs))
    if fit_errors[1] > fit_errors[0] + 1e-8:
        raise ArithmeticError("El ajuste FMM debe contener el ajuste cosinor.")

    test_errors = [0.0, 0.0]
    for held_out in range(len(BLOCKS)):
        train, test = split_block(blocks, held_out)
        for index, fit in enumerate(fit_models(train, designs)):
            test_errors[index] += squared_error(fit, test)

    return (
        tuple(math.sqrt(error / len(observed)) for error in fit_errors),
        tuple(math.sqrt(error / len(observed)) for error in test_errors),
    )


def paired_summary(pairs):
    cosinor, fmm = zip(*pairs)
    deltas = [f - c for c, f in pairs]
    return {
        "cosinor_media_recm": round(mean(cosinor), 4),
        "fmm_media_recm": round(mean(fmm), 4),
        "delta_media_fmm_menos_cosinor": round(mean(deltas), 4),
        "delta_mediana_fmm_menos_cosinor": round(median(deltas), 4),
        "personas_menor_recm_fmm": sum(delta < -1e-9 for delta in deltas),
        "personas_empate": sum(abs(delta) <= 1e-9 for delta in deltas),
        "personas_menor_recm_cosinor": sum(delta > 1e-9 for delta in deltas),
    }


def analyze(path, designs):
    fit_pairs, test_pairs = [], []
    raw_bins = 0
    evaluated_bins = [0] * len(BLOCKS)
    corrected_rows = corrected_people = 0
    with ZipFile(path) as archive:
        for participant in range(1, PARTICIPANTS + 1):
            blocks, corrected = read_blocks(archive, f"DataPaper/user_{participant}/Actigraph.csv")
            raw_bins += sum(map(len, blocks))
            corrected_rows += corrected
            corrected_people += int(corrected > 0)
            if min(map(len, blocks)) < MIN_BINS:
                continue

            in_sample, held_out = evaluate(blocks, designs)
            fit_pairs.append(in_sample)
            test_pairs.append(held_out)
            for index, block in enumerate(blocks):
                evaluated_bins[index] += len(block)

    included = len(fit_pairs)
    return {
        "version_mmash": "1.0.0",
        "unidad_recm": "latidos por minuto",
        "cobertura": {
            "personas_archivo": PARTICIPANTS,
            "personas_evaluadas": included,
            "personas_excluidas_por_cobertura": PARTICIPANTS - included,
            "intervalos_utilizables_en_archivo": raw_bins,
            "intervalos_posibles_en_archivo": PARTICIPANTS * BIN_COUNT,
            "intervalos_evaluados": sum(evaluated_bins),
            "intervalos_posibles_en_personas_evaluadas": included * BIN_COUNT,
            "intervalos_evaluados_por_bloque": dict(zip(BLOCKS, evaluated_bins)),
            "intervalos_posibles_por_bloque": included * BLOCK_BINS,
            "filas_dia_recodificado": corrected_rows,
            "personas_dia_recodificado": corrected_people,
        },
        "ajuste_muestra_completa": paired_summary(fit_pairs),
        "bloques_reservados": paired_summary(test_pairs),
    }


def self_test(designs):
    assert absolute_second("1", "09:00:00") == START_SECOND
    assert absolute_second("-29", "00:00:00") == absolute_second("2", "00:00:00")
    assert absolute_second("2", "09:00:00") - START_SECOND == DAY_SECONDS
    assert len(designs) == 1 + ALPHA_COUNT * len(OMEGA_PERCENT)
    alpha = math.tau * 17 / ALPHA_COUNT
    for omega in (1.0, 0.35):
        points = tuple(
            (index, 65 + 8 * math.cos(0.6 + 2 * math.atan(omega * math.tan((t - alpha) / 2))))
            for index, t in enumerate(ANGLES)
        )
        blocks = tuple(points[i:i + BLOCK_BINS] for i in range(0, BIN_COUNT, BLOCK_BINS))
        in_sample, held_out = evaluate(blocks, designs)
        assert in_sample[1] < 1e-10 and held_out[1] < 1e-10
        if omega == 1:
            assert in_sample[0] < 1e-10 and held_out[0] < 1e-10
        else:
            assert in_sample[0] > 1 and held_out[0] > 1

        train, test = split_block(blocks, 1)
        assert fit_models(train, designs)[1].basis.omega == omega
        changed = tuple((index, y + 100) for index, y in test)
        assert split_block((blocks[0], changed, *blocks[2:]), 1) == (train, changed)
        assert {index for index, _ in train}.isdisjoint(index for index, _ in test)
    print("Pruebas correctas: reloj, cosinor anidado, recuperación FMM y separación de bloques.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archivo", type=Path, nargs="?", help="MMASH.zip de PhysioNet v1.0.0")
    parser.add_argument("--self-test", action="store_true", help="valida los ajustes con señales conocidas")
    args = parser.parse_args()
    if args.self_test:
        self_test(design_grid())
        return
    if args.archivo is None:
        parser.error("Indica MMASH.zip o usa --self-test.")
    digest = hashlib.sha256()
    with args.archivo.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != SHA256_MMASH_1_0_0:
        parser.error("La suma SHA-256 difiere de la publicada para MMASH.zip v1.0.0.")
    result = analyze(args.archivo, design_grid())
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
