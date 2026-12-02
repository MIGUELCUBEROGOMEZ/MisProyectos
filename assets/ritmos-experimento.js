(function () {
  "use strict";

  const hoursPerCycle = 24;
  const sampleCount = 96;
  const baseline = 20;
  const amplitude = 10;
  const angles = Array.from({ length: sampleCount }, (_, index) =>
    2 * Math.PI * index / sampleCount
  );

  function phase(theta, omega) {
    // Con α = 0. atan2 conserva el coseno y el seno de la fase en el polo de tan.
    return 2 * Math.atan2(omega * Math.sin(theta / 2), Math.cos(theta / 2));
  }

  function waveValue(theta, omega, beta) {
    return baseline + amplitude * Math.cos(beta + phase(theta, omega));
  }

  function mean(values) {
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  function fittedValue(theta, fit) {
    const eta = phase(theta, fit.omega);
    return fit.intercept + fit.cosine * Math.cos(eta) + fit.sine * Math.sin(eta);
  }

  function fitHarmonics(samples, omega) {
    const phases = angles.map((theta) => phase(theta, omega));
    const cosines = phases.map(Math.cos);
    const sines = phases.map(Math.sin);
    const meanY = mean(samples);
    const meanCosine = mean(cosines);
    const meanSine = mean(sines);
    let sumCosineSquared = 0;
    let sumSineSquared = 0;
    let sumCross = 0;
    let sumWithCosine = 0;
    let sumWithSine = 0;

    // Ecuaciones normales con los dos predictores centrados.
    for (let index = 0; index < samples.length; index += 1) {
      const cosine = cosines[index] - meanCosine;
      const sine = sines[index] - meanSine;
      const y = samples[index] - meanY;
      sumCosineSquared += cosine ** 2;
      sumSineSquared += sine ** 2;
      sumCross += cosine * sine;
      sumWithCosine += y * cosine;
      sumWithSine += y * sine;
    }

    const determinant = sumCosineSquared * sumSineSquared - sumCross ** 2;
    const cosine = (sumWithCosine * sumSineSquared - sumWithSine * sumCross) / determinant;
    const sine = (sumWithSine * sumCosineSquared - sumWithCosine * sumCross) / determinant;
    const intercept = meanY - cosine * meanCosine - sine * meanSine;
    const squaredErrors = samples.map((y, index) =>
      (y - (intercept + cosine * cosines[index] + sine * sines[index])) ** 2
    );

    return { omega, intercept, cosine, sine, rmse: Math.sqrt(mean(squaredErrors)) };
  }

  function runExperiment(omega, beta) {
    const samples = angles.map((theta) => waveValue(theta, omega, beta));
    const cosinor = fitHarmonics(samples, 1);
    let fmm = cosinor;
    for (let percent = 20; percent < 100; percent += 1) {
      const candidate = fitHarmonics(samples, percent / 100);
      if (candidate.rmse < fmm.rmse) {
        fmm = candidate;
      }
    }

    const q = (1 - omega) / (1 + omega);
    const continuousCosinorError = amplitude * q * Math.sqrt((1 - q ** 2) / 2);
    return { samples, cosinor, fmm, continuousCosinorError };
  }

  function drawChart(canvas, context, result) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.scale(scale, scale);

    const left = 34;
    const right = width - 22;
    const top = 16;
    const bottom = height - 44;
    const x = (hours) => left + (right - left) * hours / hoursPerCycle;
    const y = (value) => bottom - (bottom - top) * (value - 5) / 30;

    context.font = "12px system-ui, sans-serif";
    context.fillStyle = "#263238";
    context.strokeStyle = "#d3dfda";
    context.lineWidth = 1;
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (let value = 5; value <= 35; value += 10) {
      context.beginPath();
      context.moveTo(left, y(value));
      context.lineTo(right, y(value));
      context.stroke();
      context.fillText(String(value), left - 6, y(value));
    }

    context.textAlign = "center";
    context.textBaseline = "top";
    for (let hour = 0; hour <= hoursPerCycle; hour += 6) {
      context.fillText(String(hour).padStart(2, "0") + ":00", x(hour), bottom + 6);
    }
    context.fillText("Hora del ciclo", x(12), height - 18);

    for (const [fit, color, dash] of [
      [result.fmm, "#246064", []],
      [result.cosinor, "#a33d31", [7, 5]]
    ]) {
      context.beginPath();
      context.strokeStyle = color;
      context.lineWidth = 2.7;
      context.setLineDash(dash);
      const steps = 4 * sampleCount;
      for (let index = 0; index <= steps; index += 1) {
        const fraction = index / steps;
        const value = fittedValue(2 * Math.PI * fraction, fit);
        context.lineTo(x(hoursPerCycle * fraction), y(value));
      }
      context.stroke();
    }

    context.beginPath();
    for (const [index, sample] of result.samples.entries()) {
      const pointX = x(index * hoursPerCycle / sampleCount);
      const pointY = y(sample);
      context.moveTo(pointX + 1.7, pointY);
      context.arc(pointX, pointY, 1.7, 0, 2 * Math.PI);
    }
    context.fill();
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { runExperiment, waveValue };
    return;
  }

  const lab = document.querySelector("[data-ritmos-lab]");
  const omegaInput = lab.querySelector("#ritmos-omega");
  const betaInput = lab.querySelector("#ritmos-beta");
  const currentOmega = lab.querySelector("#ritmos-omega-valor");
  const fittedOmega = lab.querySelector("#ritmos-omega-ajustado");
  const cosinorError = lab.querySelector("#ritmos-cos-error");
  const fmmError = lab.querySelector("#ritmos-fmm-error");
  const theoreticalError = lab.querySelector("#ritmos-teorico-error");
  const chart = lab.querySelector(".ritmos-chart");
  const canvas = chart.querySelector("canvas");
  const context = canvas.getContext("2d");
  const formatOmega = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
  const formatError = new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3
  });
  let result;

  function redraw() {
    if (context) {
      drawChart(canvas, context, result);
    }
  }

  function update() {
    const omega = omegaInput.valueAsNumber;
    const beta = Number(betaInput.value) * Math.PI / 2;
    result = runExperiment(omega, beta);
    const omegaText = formatOmega.format(omega);

    currentOmega.textContent = omegaText;
    omegaInput.setAttribute("aria-valuetext", omegaText);
    fittedOmega.textContent = formatOmega.format(result.fmm.omega);
    cosinorError.textContent = formatError.format(result.cosinor.rmse);
    fmmError.textContent = formatError.format(result.fmm.rmse);
    theoreticalError.textContent = formatError.format(result.continuousCosinorError);
    redraw();
  }

  lab.querySelector("fieldset").hidden = false;
  chart.hidden = !context;
  omegaInput.addEventListener("input", update);
  betaInput.addEventListener("change", update);
  lab.querySelector(".ritmos-sinusoid").addEventListener("click", () => {
    omegaInput.value = "1";
    update();
  });
  update();
  if (context) {
    new ResizeObserver(redraw).observe(canvas);
  }
})();
