"use strict";

const assert = require("node:assert/strict");
const { model, generateData, updateAssignments, elbo, fit } = require("./inferencia-cavi.js");

function near(actual, expected, message, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} frente a ${expected}`);
}

const data = generateData(4, 2023);
assert.equal(data.length, model.sampleSize);
assert.deepEqual(data, generateData(4, 2023));

// Mismos datos, dos inicializaciones. El ELBO se conserva al permutar las etiquetas.
for (const initialization of ["separated", "coincident"]) {
  const { history, state, converged } = fit(data, initialization);
  assert.ok(converged);
  for (let i = 0; i < history.length; i += 1) {
    assert.ok(Number.isFinite(history[i]));
    if (i > 0) assert.ok(history[i] >= history[i - 1] - 1e-10, `barrido ${i}`);
  }
  for (const row of state.responsibilities) {
    assert.ok(row.every((probability) => probability >= 0 && probability <= 1));
    near(row[0] + row[1], 1, "suma de responsabilidades");
  }
  assert.ok(state.variances.every((variance) => variance > 0 && variance <= model.priorVariance));
  const relabelled = {
    means: [...state.means].reverse(),
    variances: [...state.variances].reverse(),
    responsibilities: state.responsibilities.map((row) => [...row].reverse()),
  };
  const finalBound = history[history.length - 1];
  near(elbo(data, relabelled), finalBound, "ELBO al intercambiar etiquetas");
  if (initialization === "coincident") {
    assert.deepEqual(state.means, [state.means[0], state.means[0]]);
    assert.ok(state.responsibilities.every((row) => row[0] === 0.5 && row[1] === 0.5));
  }
  console.log(`${initialization}: ${history.length - 1} barridos, ELBO ${finalBound.toFixed(9)}; medias ${state.means.map((mean) => mean.toFixed(6)).join(", ")}`);
}

// Referencia independiente para un dato. Integramos ambas medias: x ~ N(0, 1 + τ²).
// Dada la etiqueta, una media se actualiza conjugadamente y la otra conserva su prior.
const observation = 1.25;
const priorVariance = model.priorVariance;
const varianceX = 1 + priorVariance;
const logEvidence = -0.5 * (Math.log(2 * Math.PI * varianceX) + observation ** 2 / varianceX);
const posteriorMean = priorVariance * observation / varianceX;
const posteriorVariance = priorVariance / varianceX;
const qVariance = 1 / (1 / priorVariance + 0.5);
const qMean = qVariance * observation / 2;

function gaussianKl(mean, variance) {
  return 0.5 * ((qVariance + (qMean - mean) ** 2) / variance - 1 + Math.log(variance / qVariance));
}

const exactGap = gaussianKl(posteriorMean, posteriorVariance) + gaussianKl(0, priorVariance);
const singleton = fit([observation], "coincident");
near(singleton.state.means[0], qMean, "media variacional con un dato");
near(singleton.state.variances[0], qVariance, "varianza variacional con un dato");
near(elbo([observation], singleton.state), logEvidence - exactGap, "referencia log p(x) − KL");
assert.ok(exactGap > 0);

// Con normales fijas e idénticas, solo cambia la entropía categórica del ELBO.
const initial = { means: [0, 0], variances: [1, 1], responsibilities: [[0.9, 0.1]] };
const updated = { ...initial, responsibilities: updateAssignments([0], initial.means, initial.variances) };
assert.deepEqual(updated.responsibilities, [[0.5, 0.5]]);

function categoricalEntropy([first, second]) {
  return -first * Math.log(first) - second * Math.log(second);
}

const entropyGain = Math.log(2) - categoricalEntropy(initial.responsibilities[0]);
const appendixDelta = categoricalEntropy(initial.responsibilities[0]) - categoricalEntropy(updated.responsibilities[0]);
near(elbo([0], updated) - elbo([0], initial), entropyGain, "aumento del ELBO en la coordenada categórica");
near(appendixDelta, -entropyGain, "cambio del diagnóstico publicado en el mismo paso");
console.log(`Referencia exacta superada. Contraejemplo: ΔELBO = ${entropyGain.toFixed(9)}, Δdiagnóstico = ${appendixDelta.toFixed(9)} nats.`);

// Integra la media de un grupo, dada la asignación, con el mismo prior de CAVI.
function integratedLogDensity(group) {
  let sum = 0;
  let squares = 0;
  for (const x of group) {
    sum += x;
    squares += x ** 2;
  }
  const priorTimesCount = priorVariance * group.length;
  return -0.5 * (group.length * Math.log(2 * Math.PI) + Math.log1p(priorTimesCount)
    + squares - priorVariance * sum ** 2 / (1 + priorTimesCount));
}

// Cada bit del índice indica el componente de una observación. Solo se usa con muestras pequeñas.
function exactTwoComponentPosterior(observations) {
  const logLabelPrior = -observations.length * Math.log(2);
  const logJoint = Array.from({ length: 2 ** observations.length }, (_, label) => {
    const groups = [[], []];
    for (let i = 0; i < observations.length; i += 1) {
      groups[(label >> i) & 1].push(observations[i]);
    }
    return logLabelPrior + integratedLogDensity(groups[0]) + integratedLogDensity(groups[1]);
  });
  const maximum = Math.max(...logJoint);
  const weights = logJoint.map((value) => Math.exp(value - maximum));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return { logEvidence: maximum + Math.log(total), probabilities: weights.map((weight) => weight / total), logJoint };
}

function firstPairCoassignment(probabilities) {
  // Los dos bits inferiores coinciden para 00 y 11.
  return probabilities.reduce((sum, probability, label) => {
    return label % 4 === 0 || label % 4 === 3 ? sum + probability : sum;
  }, 0);
}

const exactSingleton = exactTwoComponentPosterior([observation]);
near(exactSingleton.logEvidence, logEvidence, "evidencia exacta de un solo dato");
for (const probability of exactSingleton.probabilities) near(probability, 0.5, "etiquetas con un solo dato");

const smallData = [-2, -1, 1, 2];
const [first, second] = smallData;
// Referencia independiente con dos datos. Si comparten media, suma y diferencia
// ortonormales son normales independientes con varianzas 1 + 2τ² y 1.
function normalDensity(value, variance) {
  return Math.exp(-0.5 * value ** 2 / variance) / Math.sqrt(2 * Math.PI * variance);
}

const sameDensity = normalDensity((first + second) / Math.SQRT2, 1 + 2 * priorVariance)
  * normalDensity((first - second) / Math.SQRT2, 1);
const differentDensity = normalDensity(first, varianceX) * normalDensity(second, varianceX);
const exactPair = exactTwoComponentPosterior([first, second]);
near(exactPair.logEvidence, Math.log((sameDensity + differentDensity) / 2), "evidencia exacta con dos datos");
near(firstPairCoassignment(exactPair.probabilities), sameDensity / (sameDensity + differentDensity), "coasignación exacta con dos datos");

const exactSmall = exactTwoComponentPosterior(smallData);
const { probabilities } = exactSmall;
near(probabilities.reduce((sum, probability) => sum + probability, 0), 1, "normalización de los 16 etiquetados");
for (let label = 0; label < probabilities.length; label += 1) {
  near(probabilities[label], probabilities[probabilities.length - 1 - label], "simetría al intercambiar las etiquetas");
}
near(exactTwoComponentPosterior([...smallData].reverse()).logEvidence, exactSmall.logEvidence, "evidencia al reordenar las observaciones");

const exactCoassignment = firstPairCoassignment(probabilities);
const logJoint1122 = exactSmall.logJoint[0b1100];
console.log(`Muestra fija ${JSON.stringify(smallData)}. log p(x) = ${exactSmall.logEvidence.toFixed(9)}. P(c1 = c2 | x) = ${exactCoassignment.toFixed(9)}.`);
console.log(`Etiquetado 1122. log p(x, c) = ${logJoint1122.toFixed(9)}. P(c | x) = ${probabilities[0b1100].toFixed(9)}.`);

for (const initialization of ["separated", "coincident"]) {
  const { state, history, converged } = fit(smallData, initialization);
  assert.ok(converged);
  const bound = history[history.length - 1];
  const gap = exactSmall.logEvidence - bound;
  assert.ok(gap > 0);
  const [firstRow, secondRow] = state.responsibilities;
  const variationalCoassignment = firstRow[0] * secondRow[0] + firstRow[1] * secondRow[1];
  console.log(`${initialization}: ${history.length - 1} barridos, ELBO = ${bound.toFixed(9)}, brecha = ${gap.toFixed(9)}, q(c1 = c2) = ${variationalCoassignment.toFixed(9)}.`);
}
