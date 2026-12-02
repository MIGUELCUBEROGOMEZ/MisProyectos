# Fuentes de los estudios del portafolio

Estas fuentes de Quarto proceden del libro «Mis Proyectos». Las páginas publicadas en la raíz conservan las figuras, las salidas, el código y los identificadores de sección de los informes originales. Los resúmenes, los pies de figura y la navegación corresponden a la edición del portafolio. Las cifras de la nueva presentación proceden de los informes y se indica cuando se han redondeado.

| Fuente recuperada | Página publicada |
| --- | --- |
| [EDA.qmd](./EDA.qmd) | [Análisis exploratorio de Kepler](../EDA.html) |
| [clusters.qmd](./clusters.qmd) | [Segmentación de clientes](../clusters.html) |
| [Rainprediction.qmd](./Rainprediction.qmd) | [Predicción de lluvia en Australia](../Rainprediction.html) |
| [zumonaranjas.qmd](./zumonaranjas.qmd) | [Validación cruzada en compras de zumo](../zumonaranjas.html) |
| [TFG.qmd](./TFG.qmd) | [Capítulo original de inferencia variacional](../TFG.html) |

En la configuración histórica del libro, `Eda.qmd` y `clusters.qmd` no coincidían en mayúsculas y minúsculas con `EDA.qmd` y `Clusters.qmd`. El proyecto de consulta usa los nombres exactos de la tabla, conserva las rutas publicadas y toma las figuras de lluvia de `../imagenes/`. Se sustituyeron las rutas absolutas de Windows por rutas relativas.

## Datos y resultados disponibles

- **Kepler.** Se recuperó `cumulative_2023.12.31_07.27.29.csv` con 9.564 filas y 49 columnas. Dos archivos de la entrega contienen copias idénticas. La descarga del portafolio conserva la tabla del componente interactivo publicado, con UTF-8, punto decimal y `NA` para los nulos. El cotejo confirmó columnas, orden de filas, textos y ausencias. De las 468.636 celdas, 60.831 tienen una diferencia numérica de hasta 0,00005, compatible con el redondeo a cuatro decimales al serializar. Para ejecutar el código histórico use el CSV recuperado. Las descargas actuales del archivo pueden reflejar actualizaciones. [Tabla acumulativa KOI, DOI 10.26133/NEA4](https://doi.org/10.26133/NEA4) · [CSV publicado](../assets/estudios-kepler-koi.csv).
- **Segmentación.** `Credit_Card_Segmentation.csv` coincide byte por byte con `CC GENERAL.csv`, publicado por Arjun Bhasin en Kaggle bajo CC0. Tiene 8.950 filas y 18 columnas. Las 153 cifras cotejadas del resumen numérico de las 17 variables coinciden a la precisión publicada. El importador acepta ambos nombres y usa el que espera el código de R. [Credit Card Dataset for Clustering](https://www.kaggle.com/datasets/arjunbhasin2013/ccdata).
- **Lluvia.** `weatherAUS.csv` coincide byte por byte con el CSV de Kaggle y con el del ZIP archivado. Tiene 145.460 filas, 23 columnas y 49 estaciones, con fechas del 1 de noviembre de 2007 al 25 de junio de 2017. El cotejo reprodujo las cinco tablas categóricas. En la tabla histórica por estación se encontraron 23 recuentos diferentes y falta SalmonGums. Las copias numeradas del CSV tienen otras dimensiones. El Bureau of Meteorology recogió las observaciones, Graham Williams las compiló para Rattle y Joe Young publicó la copia en Kaggle. La ficha remite a su descripción para las condiciones de uso y atribuye los derechos a la Commonwealth of Australia (2010), Bureau of Meteorology. [Rain in Australia](https://www.kaggle.com/datasets/jsphyg/weather-dataset-rattle-package).
- **Zumo.** `ISLR2::OJ` se puede usar sin conexión con el paquete de R instalado. La variable objetivo es `Purchase` y representa la marca comprada. Las salidas publicadas registran la tasa de acierto bajo el rótulo «Precision». [Manual de ISLR2, entrada OJ](https://cran.r-project.org/web/packages/ISLR2/ISLR2.pdf#page=15).
- **TFG.** El capítulo original conserva los resultados y diagnósticos de sus ejemplos, incluidas simulaciones sin semilla. El nuevo caso de estudio explica las discrepancias y distingue la evidencia del TFG de las simulaciones del explorador. [Caso de estudio de inferencia variacional](../inferencia.html).

## Importación local verificada

El importador coteja por nombre y SHA-256 los CSV y los guiones Scala recuperados. Ejecute estos comandos desde la raíz del repositorio. El primero muestra el inventario y el segundo verifica un archivo. El tercero prepara los insumos en una copia de trabajo separada.

```sh
python fuentes/importar_datos.py --listar
python fuentes/importar_datos.py "ruta/al/weatherAUS.csv"
python fuentes/importar_datos.py --destino "../copia-local/fuentes/datos" "ruta/al/CC GENERAL.csv"
```

Puede pasar varios archivos en una llamada. Para usar un ZIP, extraiga solo el miembro que aparece en el inventario y pase ese archivo suelto. Los CSV se colocan en `datos/` y los guiones en `datos/lluvia/`. La carpeta `datos/` de la copia de trabajo queda excluida de Git.

## Guiones históricos de lluvia

Se localizaron los guiones originales de Spark y Scala en el material de TESCC. Las cuatro fuentes finales también están en la copia de trabajo del libro y coinciden por SHA-256. El importador conserva los originales en local y el portafolio presenta los resultados del trabajo en equipo.

| Archivos | Contenido |
| --- | --- |
| `ExploracionDatos.txt` | Exploración de los datos meteorológicos |
| `Script1.scala` y `Script2.scala` | Preparación, entrenamiento y evaluación del árbol inicial |
| `CuberoM_EntregaIndividual2.scala` | Trabajo individual de Miguel Cubero Gómez sobre el ajuste de `maxBins` |
| `TerceraEntregaModelo1Scrip1.txt` y `TerceraEntregaModelo1Scrip2.txt` | Entrenamiento y evaluación del bosque aleatorio de la entrega en equipo |
| `TerceraEntregaModelo2Scrip1.txt` y `TerceraEntregaModelo2Scrip2.txt` | Entrenamiento y evaluación de la regresión logística de la entrega en equipo |

En una copia local de los guiones, ajuste `PATH` para que apunte a la carpeta de trabajo con `weatherAUS.csv`. Los guiones de evaluación requieren los modelos guardados en `modelo`, `modelo1` y `modelo2`, junto a `testdatosDF.parquet`, `test1FeaturesLabelDF.parquet` y `test2FeaturesLabelDF.parquet`. Esas salidas y la configuración exacta del entorno Spark siguen sin recuperarse. Una ejecución de los guiones de entrenamiento volvería a generarlas y escribiría sus propios resultados.

La revisión estática encontró dos detalles que afectan a la lectura de la entrega final. El bucle de filtrado vuelve a usar la tabla de origen en cada paso, por lo que al final solo queda aplicado el filtro de `RainTomorrow`. Además, el indexado alfabético descendente asigna 0 a `Yes` y 1 a `No`. Según las matrices del informe, la tasa de detección de días con lluvia es 48,0 % para el bosque aleatorio y 54,0 % para la regresión logística. Esos porcentajes se calcularon a partir de las matrices publicadas. Los guiones calculan las áreas de la tabla con etiquetas predichas y generan por separado puntos ROC con probabilidades. [Documentación de `StringIndexer`](https://spark.apache.org/docs/3.5.7/ml-features.html#stringindexer).

## Consulta y mantenimiento

Genere las vistas locales desde la raíz del repositorio con este comando.

```sh
quarto render fuentes -M engine:markdown
```

El modificador `-M engine:markdown` selecciona el motor Markdown. Así Quarto escribe las vistas en `fuentes/_vista/` sin invocar `Rscript`. Las figuras preexistentes de lluvia y del TFG se incrustan desde el repositorio. Las salidas históricas de R y las demás figuras están en los capítulos publicados en la raíz. [Opciones de ejecución de Quarto](https://quarto.org/docs/computations/execution-options.html).

1. Edite el texto introductorio, los enlaces, las descripciones de figuras o la presentación de tablas en el HTML correspondiente y en `assets/estudios.css` cuando proceda. Si cambia un título o un resumen, actualice su entrada en `search.json`. Mantenga los enlaces a los identificadores históricos y abra las páginas desde un servidor HTTP estático.
2. Edite el `.qmd` cuando cambie la fuente del informe y genere una vista de consulta. Tras revisar el cambio, traslade la parte pertinente al capítulo publicado. Quarto genera una vista aparte. Sustituir un capítulo por la vista eliminaría los resúmenes, la navegación editorial y las salidas originales de R.
3. Para una nueva ejecución en R, use una copia de trabajo con `engine: knitr`, habilite la ejecución e instale las bibliotecas que carga el capítulo. Importe los CSV verificados al directorio `datos/` de esa copia. Las versiones exactas de R y los paquetes siguen sin identificarse. Registre las versiones y el origen de los datos con los resultados nuevos.

Las vistas, las cachés y los datos de trabajo se excluyen del control de versiones. La descarga de Kepler es el único conjunto completo que se distribuye aquí. No se necesitan enlaces simbólicos ni carpetas de trabajo del equipo original.
