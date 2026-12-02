# Matemáticas aplicadas · Miguel Cubero Gómez

Portafolio en español de los trabajos de Matemáticas de la Universidad de Valladolid. El buscador admite consultas como «Kepler» o «¿Cuántas personas participaron en el estudio del sueño?». Cuando reconoce una pregunta, enlaza la respuesta con la sección del estudio que la justifica. [Sitio publicado en GitHub Pages](https://miguelcuberogomez.github.io/MisProyectos/).

| Estudio | Material |
| --- | --- |
| [Inferencia variacional · TFG, 2023](./inferencia.html) | Fotografías e histogramas del estudio original, derivación del ELBO y explorador CAVI. Un ejemplo de cuatro observaciones permite comparar la aproximación con la posterior exacta. [Memoria en UVaDOC](https://uvadoc.uva.es/handle/10324/63175). |
| [Ritmos circadianos · TFM, 2024](./ritmos.html) | Análisis de las señales de MMASH, figura original de las autofunciones y comparación de cosinor y FMM. Se identifican los resultados publicados y los cálculos nuevos. [Memoria en UVaDOC](https://uvadoc.uva.es/handle/10324/73993). |

Los informes de [Kepler](./EDA.html), [segmentación de clientes](./clusters.html), [lluvia en Australia](./Rainprediction.html) y [clasificación de compras](./zumonaranjas.html) incluyen el análisis detallado. La [guía de las fuentes](./fuentes/README.md) explica cómo consultar los archivos Quarto recuperados y reproducir sus vistas.

## Abrir el portafolio

Desde la raíz del repositorio, ejecuta `python -m http.server 8000 --bind 127.0.0.1` y abre [la portada local](http://127.0.0.1:8000/). Las páginas, los gráficos y los experimentos se sirven como ficheros estáticos.

## Comprobar los resultados

Desde la raíz, con Python 3.9 o posterior y Node.js, ejecuta

```sh
python pruebas/verificar_enlaces.py
node assets/inferencia-validacion.cjs
node assets/ritmos-pruebas.cjs
python analisis/comparar_mmash.py --self-test
```

Para comprobar los resúmenes del cuestionario MEQ y de edad, y la comparación de los modelos sobre frecuencia cardiaca, usa el archivo `MMASH.zip` de la versión 1.0.0. Los programas verifican su huella SHA-256 y producen resultados agregados. Sustituye `MMASH.zip` por su ruta local si está en otro directorio. [Datos de Rossi y colaboradores en PhysioNet](https://physionet.org/content/mmash/1.0.0/).

```sh
python analisis/verificar_mmash.py MMASH.zip
python analisis/comparar_mmash.py MMASH.zip
```
