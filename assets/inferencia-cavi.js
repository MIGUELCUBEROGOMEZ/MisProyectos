/* Núcleo CAVI para dos gaussianas univariantes, compartido por la página y la prueba. */
(function () {
  "use strict";

  const model = Object.freeze({
    components: 2,
    sampleSize: 100,
    priorVariance: 4,
    maxSweeps: 200,
    tolerance: 1e-8,
  });

  function uniformGenerator(seed) {
    let state = seed >>> 0;
    return function nextUniform() {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return (state + 0.5) / 2 ** 32;
    };
  }

  function generateData(separation, seed) {
    const uniform = uniformGenerator(seed);
    return Array.from({ length: model.sampleSize }, () => {
      const center = (uniform() < 0.5 ? -1 : 1) * separation / 2;
      const noise = Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
      return center + noise;
    });
  }

  function updateAssignments(data, means, variances) {
    return data.map((observation) => {
      const scores = means.map((mean, k) => -0.5 * ((observation - mean) ** 2 + variances[k]));
      const maximum = Math.max(...scores);
      const weights = scores.map((score) => Math.exp(score - maximum));
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      return weights.map((weight) => weight / total);
    });
  }

  function updateMeans(data, responsibilities) {
    const mass = Array(model.components).fill(0);
    const weightedSum = Array(model.components).fill(0);

    for (let i = 0; i < data.length; i += 1) {
      for (let k = 0; k < model.components; k += 1) {
        mass[k] += responsibilities[i][k];
        weightedSum[k] += responsibilities[i][k] * data[i];
      }
    }

    const variances = mass.map((count) => 1 / (1 / model.priorVariance + count));
    const means = weightedSum.map((sum, k) => variances[k] * sum);
    return { means, variances, responsibilities };
  }

  function elbo(data, { means, variances, responsibilities }) {
    // Constantes de la categoría uniforme y de la normal de observación.
    let value = -data.length * (Math.log(model.components) + 0.5 * Math.log(2 * Math.PI));

    for (let k = 0; k < model.components; k += 1) {
      const variance = variances[k];
      const secondMoment = means[k] ** 2 + variance;
      // Menos KL de la normal variacional de la media a su prior normal.
      value -= 0.5 * (secondMoment / model.priorVariance - 1 + Math.log(model.priorVariance / variance));
    }

    for (let i = 0; i < data.length; i += 1) {
      for (let k = 0; k < model.components; k += 1) {
        const probability = responsibilities[i][k];
        const expectedSquare = (data[i] - means[k]) ** 2 + variances[k];
        value -= 0.5 * probability * expectedSquare;
        // Entropía categórica, con el convenio 0 log(0) = 0.
        if (probability > 0) value -= probability * Math.log(probability);
      }
    }

    return value;
  }

  function fit(data, initialization = "separated") {
    let state = {
      means: initialization === "coincident" ? [0, 0] : [-1, 1],
      variances: [model.priorVariance, model.priorVariance],
      responsibilities: data.map(() => [0.5, 0.5]),
    };
    const history = [elbo(data, state)];
    let converged = false;

    for (let sweep = 1; sweep <= model.maxSweeps; sweep += 1) {
      const responsibilities = updateAssignments(data, state.means, state.variances);
      state = updateMeans(data, responsibilities);
      const bound = elbo(data, state);
      const change = bound - history[history.length - 1];
      history.push(bound);

      if (Math.abs(change) <= model.tolerance) {
        converged = true;
        break;
      }
    }

    return { state, history, converged };
  }

  const api = { model, generateData, updateAssignments, elbo, fit };
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    globalThis.inferenciaCavi = api;
  }
})();
