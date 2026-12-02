"""Verifica e importa por separado los archivos históricos de los estudios."""

import argparse
import hashlib
from pathlib import Path


KEPLER = "cumulative_2023.12.31_07.27.29.csv"
TARJETAS = "Credit_Card_Segmentation.csv"
LLUVIA = "weatherAUS.csv"

CSV = {
    KEPLER: "b82614b530071a728caf5f21915520ccb20dd7d079e45b59e106369e68b8fe41",
    TARJETAS: "29eea6389837c40fd760c927b5782563edeff55a37824598489716bdb3563be1",
    LLUVIA: "573fd715cd69fcacc4df32024d823b450ae3edaae7e8ff2eeb623adbed424014",
}

# Material de TESCC. Los guiones de la entrega final se conservan como archivos
# de trabajo del equipo, con sus nombres y bytes originales.
SCALA = {
    "ExploracionDatos.txt": "34028752715698c460ac1335867397eb21f41e445633240dab21a553860a743b",
    "Script1.scala": "9c79a3b953009aa6bd858673b431bb034d375db713934b3c82957e7be68526d6",
    "Script2.scala": "f77f0ee98c10e5925a752bd9dd005e6d7a47f1b3407fde1f45fb20170101d59f",
    "CuberoM_EntregaIndividual2.scala": "2d5cecf972b3971a7f7847a3560c5b8bb09004cbfccf9bbfe805ffedff7c142f",
    "TerceraEntregaModelo1Scrip1.txt": "f9369791495c5b6212e1750ff1c7a23e7574c7ebd22a4b508ba4a7a05470866c",
    "TerceraEntregaModelo1Scrip2.txt": "67a0921a3e094bd5d15a30a17d4bc5e158517cc3ee64011a3fbcb34d7efa1f4c",
    "TerceraEntregaModelo2Scrip1.txt": "a04ad2a55fa4ae844c8688a4e9d54f206d765c44e779be20516a08206973db48",
    "TerceraEntregaModelo2Scrip2.txt": "b13e0a05585f5cf91ce727e0c66fc71fd95524445796f9182bf9ae39596c161e",
}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archivos", nargs="*", type=Path, help="CSV o guiones sueltos")
    parser.add_argument(
        "--destino", type=Path, help="carpeta local datos/ de una copia de trabajo"
    )
    parser.add_argument("--listar", action="store_true", help="muestra nombres y SHA-256")
    args = parser.parse_args()
    aceptados = {nombre: (Path(nombre), digest) for nombre, digest in CSV.items()}
    aceptados["CC GENERAL.csv"] = (Path(TARJETAS), CSV[TARJETAS])
    aceptados.update(
        {nombre: (Path("lluvia") / nombre, digest) for nombre, digest in SCALA.items()}
    )

    if args.listar:
        for nombre, (destino, digest) in aceptados.items():
            print(f"{digest}  {nombre} -> {destino.as_posix()}")
        return
    if not args.archivos:
        parser.error("Indique al menos un archivo o use --listar.")

    verificados = {}
    for archivo in args.archivos:
        entrada = aceptados.get(archivo.name)
        if entrada is None:
            parser.error(f"{archivo.name} no pertenece al inventario.")
        destino, esperado = entrada
        try:
            contenido = archivo.read_bytes()
        except OSError as error:
            parser.error(str(error))
        if sha256(contenido) != esperado:
            parser.error(f"{archivo.name} difiere de la versión histórica (SHA-256).")
        verificados[destino] = contenido
        print(f"{archivo.name} verificado")

    if args.destino is None:
        return
    try:
        pendientes = {}
        for relativo, contenido in verificados.items():
            destino = args.destino / relativo
            if destino.exists():
                if destino.read_bytes() != contenido:
                    parser.error(f"Ya existe un archivo distinto en {destino}.")
            else:
                pendientes[destino] = contenido
        for destino, contenido in pendientes.items():
            destino.parent.mkdir(parents=True, exist_ok=True)
            salida = destino.open("xb")
            try:
                with salida:
                    salida.write(contenido)
            except OSError:
                destino.unlink()
                raise
            print(f"Copia local en {destino}")
    except OSError as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
