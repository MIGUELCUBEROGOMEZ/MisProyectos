const buscador = document.querySelector("#busqueda-proyectos");
const filtro = buscador.querySelector("input");
const estado = buscador.querySelector("[role='status']");
const panelRespuesta = buscador.querySelector("#respuesta-busqueda");
const bloquesRespuesta = panelRespuesta.querySelectorAll("[data-respuesta]");

const conectores = new Set([
  "a", "al", "con", "de", "del", "el", "en", "es", "esta", "estan", "este", "fue", "fueron",
  "ha", "han", "hay", "la", "las", "le", "lo", "los", "me", "para", "se", "sobre", "su", "sus",
  "un", "una", "unos", "unas", "miguel", "cubero", "gomez", "puedo", "puedes", "puede",
  "podria", "decir", "dime", "saber", "quiero", "quisiera",
]);
const marcoBusqueda = new Set([
  "buscar", "busco", "como", "cual", "cuales", "cuando", "cuanto", "cuanta", "cuantos", "cuantas",
  "donde", "encontrar", "encuentro", "estudio", "estudios", "por", "proyecto", "proyectos",
  "que", "quien", "quienes", "sabes", "trabajo", "trabajos", "ver", "y",
]);

const variantes = [
  [/^bayes(?:ian[oa]s?)?$/, "bayes"],
  [/^(?:proyectos?|trabajos?|estudios?)$/, "proyecto"],
  [/^(?:metodos?|modelos?|algoritmos?|clasificadores?)$/, "modelo"],
  [/^(?:us|utiliz|aplic)(?:a|an|o|aron|ar)$/, "usar"],
  [/^(?:cuant[oa]s?|numero|cantidad)$/, "cantidad"],
  [/^(?:personas?|sujetos?|participantes?|particip(?:a|an|o|aron|ar))$/, "participante"],
  [/^suenos?$/, "sueno"],
  [/^circadian[oa]s?$/, "circadiano"],
  [/^(?:lluvias?|llueve|llovio|llover(?:a|ia)?)$/, "lluvia"],
  [/^mejor(?:es)?$/, "mejor"],
  [/^(?:eligio|eligieron|elegir|elegid[oa]|selecciono|seleccionaron|seleccionad[oa]|gano)$/, "elegir"],
  [/^(?:codigos?|scripts?)$/, "codigo"],
];

const respuestas = [
  {
    tipo: "bayes",
    proyecto: "./inferencia.html",
    requiere: [["bayes"], ["proyecto", "donde"], ["que", "cual", "cuales", "donde"]],
    admite: ["usar", "modelo", "inferencia", "variacional", "estadistica", "tfg"],
  },
  {
    tipo: "participantes",
    proyecto: "./ritmos.html",
    requiere: [["cantidad"], ["participante"], ["sueno", "mmash", "tfm", "circadiano"]],
    admite: ["que", "proyecto", "ritmo", "ritmos", "analisis", "hubo", "tuvo", "incluyo", "total"],
  },
  {
    tipo: "lluvia",
    proyecto: "./Rainprediction.html",
    requiere: [["lluvia"], ["modelo"], ["mejor", "elegir"]],
    admite: [
      "que", "cual", "cuales", "australia", "proyecto", "informe", "resultado", "resultados",
      "predecir", "predice", "predijo", "prediccion", "pronosticar", "funciono", "dio", "obtuvo",
      "rendimiento", "dia", "siguiente", "si",
    ],
  },
  {
    tipo: "codigo",
    proyecto: "./inferencia.html",
    requiere: [
      ["codigo"], ["tfg", "variacional"],
      ["donde", "ver", "consultar", "consulto", "encontrar", "encuentro", "acceder", "r", "fuente"],
    ],
    admite: ["que", "cual", "original", "proyecto", "capitulo", "inferencia"],
  },
];

function palabras(texto) {
  return texto.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];
}

function normalizarConcepto(palabra) {
  return variantes.find(([patron]) => patron.test(palabra))?.[1] ?? palabra;
}

function reconocerRespuesta(consulta) {
  const conceptos = consulta.map(normalizarConcepto);

  // Una negación, otro tema o una precisión desconocida quedan fuera de la regla.
  const candidatas = respuestas.filter(({ requiere, admite }) => {
    const vocabulario = requiere.flat().concat(admite);
    return requiere.every((opciones) => opciones.some((opcion) => conceptos.includes(opcion)))
      && conceptos.every((concepto) => vocabulario.includes(concepto));
  });

  return candidatas.length === 1 ? candidatas[0] : null;
}

const grupos = Array.from(document.querySelectorAll("[data-project-group]"), (seccion) => ({
  seccion,
  proyectos: Array.from(seccion.querySelectorAll("[data-keywords]"), (ficha) => ({
    ficha,
    enlace: ficha.querySelector("h4 a").getAttribute("href"),
    indice: palabras(ficha.textContent + " " + ficha.dataset.keywords).join(" "),
  })),
}));

function filtrarProyectos() {
  const consulta = palabras(filtro.value).join(" ")
    .replace(/\b(?:trabajo (?:de )?)?fin(?: de)? (grado|master)\b/g,
      (_frase, nivel) => nivel === "grado" ? "tfg" : "tfm")
    .split(" ")
    .filter((palabra) => palabra && !conectores.has(palabra));
  const respuesta = reconocerRespuesta(consulta);
  const etiquetas = consulta.filter((palabra) => !marcoBusqueda.has(palabra))
    .map((palabra) => [palabra, normalizarConcepto(palabra)]);

  for (const bloque of bloquesRespuesta) {
    bloque.hidden = bloque.dataset.respuesta !== respuesta?.tipo;
  }
  panelRespuesta.hidden = !respuesta;

  let total = 0;

  for (const grupo of grupos) {
    let coincidencias = 0;

    for (const proyecto of grupo.proyectos) {
      const coincide = respuesta
        ? proyecto.enlace === respuesta.proyecto
        : etiquetas.every(([palabra, concepto]) =>
          proyecto.indice.includes(palabra) || proyecto.indice.includes(concepto));
      proyecto.ficha.hidden = !coincide;
      coincidencias += Number(coincide);
    }

    grupo.seccion.hidden = coincidencias === 0;
    total += coincidencias;
  }

  let mensaje = total === 1 ? "1 proyecto" : total + " proyectos";
  if (total === 0) mensaje = "No hay proyectos que coincidan.";
  if (respuesta) mensaje += " · Respuesta disponible";
  if (estado.textContent !== mensaje) estado.textContent = mensaje;
}

filtro.addEventListener("input", filtrarProyectos);
buscador.hidden = false;
filtrarProyectos();
