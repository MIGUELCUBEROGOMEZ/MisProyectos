const assert = require("node:assert/strict");
const { runExperiment, waveValue } = require("./ritmos-experimento.js");

function near(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${label}: ${actual} ≠ ${expected}`);
}

// Independiente de la implementación con atan2, en un ángulo fuera del polo.
const theta = 0.4;
const omega = 0.35;
const beta = Math.PI / 2;
near(
  waveValue(theta, omega, beta),
  20 + 10 * Math.cos(beta + 2 * Math.atan(omega * Math.tan(theta / 2))),
  "Fórmula FMM del TFM"
);
near(waveValue(Math.PI, omega, 0), 10, "Continuidad en el polo");
near(waveValue(theta + 2 * Math.PI, omega, beta), waveValue(theta, omega, beta), "Periodicidad");
near(waveValue(3 * Math.PI / 2, 1, beta), 30, "Signo de la fase del cosinor");

const workedCase = runExperiment(omega, beta);
near(workedCase.cosinor.rmse, 2.9839726597923133, "RECM del ejemplo");
near(workedCase.fmm.sine, -10, "Coeficiente de la fase con β = π/2");
assert.equal(workedCase.samples.length, 96);

for (const shape of [0, Math.PI / 2, Math.PI]) {
  for (const pointing of [0.20, 0.35, 0.67, 0.99, 1]) {
    const { cosinor, fmm, continuousCosinorError } = runExperiment(pointing, shape);
    assert.equal(fmm.omega, pointing);
    near(fmm.rmse, 0, "Recuperación de la onda FMM");
    near(cosinor.rmse, continuousCosinorError, "Proyección discreta frente a la continua");
    if (pointing === 1) {
      near(cosinor.rmse, 0, "Caso sinusoidal anidado");
    }
  }
}

const offGrid = runExperiment(0.356, beta);
assert.equal(offGrid.fmm.omega, 0.36);
assert.ok(offGrid.fmm.rmse > 0 && offGrid.fmm.rmse < offGrid.cosinor.rmse);
console.log("Pruebas correctas: fase, periodicidad, recuperación FMM y RECM del cosinor.");
