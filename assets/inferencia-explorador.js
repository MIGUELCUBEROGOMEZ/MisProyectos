(function () {
  "use strict";

  const { generateData, fit } = globalThis.inferenciaCavi;
  const panel = document.getElementById("cavi-interactivo");
  const form = document.getElementById("cavi-controles");
  const separation = document.getElementById("cavi-separacion");
  const separationValue = document.getElementById("cavi-separacion-valor");
  const initialization = document.getElementById("cavi-inicio");
  const seed = document.getElementById("cavi-semilla");
  const status = document.getElementById("cavi-estado");
  const elboCanvas = document.getElementById("cavi-elbo");
  const assignmentCanvas = document.getElementById("cavi-asignaciones");
  const formatter = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 6, useGrouping: false });
  const componentFormatter = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 4, useGrouping: false });
  const axisFormatter = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2, useGrouping: false });
  const scientificFormatter = new Intl.NumberFormat("es-ES", { notation: "scientific", maximumFractionDigits: 2 });
  let currentRun;

  function format(value, selectedFormatter = formatter) {
    return selectedFormatter.format(value).replace(/-/g, "−");
  }

  function fillTable(id, rows) {
    const elements = rows.map(([label, ...values]) => {
      const row = document.createElement("tr");
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = label;
      row.append(heading);

      for (const value of values) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    });
    document.getElementById(id).replaceChildren(...elements);
  }

  function evenlySpaced(start, end, intervals) {
    return Array.from({ length: intervals + 1 }, (_, i) => start + (end - start) * i / intervals);
  }

  function drawPlot(canvas, { points, xTicks, yTicks, xTitle, yTitle, line = false, reference }) {
    const { width, height } = canvas.getBoundingClientRect();
    const context = canvas.getContext("2d");
    if (!context || width <= 0 || height <= 0) return;

    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);

    const left = 53;
    const top = 31;
    const right = width - 20;
    const bottom = height - 39;
    const xMin = xTicks[0];
    const yMin = yTicks[0];
    const xSpan = xTicks[xTicks.length - 1] - xMin;
    const ySpan = yTicks[yTicks.length - 1] - yMin;
    const xAt = (value) => left + (right - left) * (value - xMin) / xSpan;
    const yAt = (value) => bottom - (bottom - top) * (value - yMin) / ySpan;
    context.font = "12px system-ui, sans-serif";
    context.fillStyle = "#263238";
    context.textAlign = "right";
    context.textBaseline = "middle";
    context.strokeStyle = "#d2dfdb";

    for (const tick of yTicks) {
      const y = yAt(tick);
      context.fillText(format(tick, axisFormatter), left - 8, y);
      context.beginPath();
      context.moveTo(left, y);
      context.lineTo(right, y);
      context.stroke();
    }

    context.strokeStyle = "#637a77";
    context.beginPath();
    context.moveTo(left, top);
    context.lineTo(left, bottom);
    context.lineTo(right, bottom);
    context.stroke();

    context.textAlign = "center";
    context.textBaseline = "top";
    for (const tick of xTicks) {
      context.fillText(format(tick, axisFormatter), xAt(tick), bottom + 5);
    }
    context.fillText(xTitle, (left + right) / 2, height - 15);
    context.textAlign = "left";
    context.fillText(yTitle, left, 5);

    if (reference !== undefined) {
      context.strokeStyle = "#637a77";
      context.setLineDash([4, 4]);
      context.beginPath();
      context.moveTo(left, yAt(reference));
      context.lineTo(right, yAt(reference));
      context.stroke();
      context.setLineDash([]);
    }

    if (line) {
      context.strokeStyle = "#245a60";
      context.fillStyle = "#245a60";
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(xAt(points[0][0]), yAt(points[0][1]));
      for (const [x, y] of points.slice(1)) context.lineTo(xAt(x), yAt(y));
      context.stroke();
    } else {
      context.fillStyle = "rgba(36, 90, 96, 0.65)";
    }

    // En series largas, la línea deja ver mejor los cambios que un punto por barrido.
    if (!line || points.length <= 24) {
      for (const [x, y] of points) {
        context.beginPath();
        context.arc(xAt(x), yAt(y), line ? 3.2 : 2.7, 0, 2 * Math.PI);
        context.fill();
      }
    }
  }

  function renderPlots() {
    const { data, result } = currentRun;
    const { state, history } = result;
    const sweeps = history.length - 1;
    const low = Math.min(...history);
    const high = Math.max(...history);
    const padding = Math.max(0.5, (high - low) * 0.06);
    const sweepStep = Math.max(1, Math.ceil(sweeps / 4));
    const intervals = Math.ceil(sweeps / sweepStep);

    drawPlot(elboCanvas, {
      points: history.map((bound, i) => [i, bound]),
      xTicks: evenlySpaced(0, intervals * sweepStep, intervals),
      yTicks: evenlySpaced(Math.floor(low - padding), Math.ceil(high + padding), 4),
      xTitle: "Barrido",
      yTitle: "ELBO (nats)",
      line: true,
    });
    drawPlot(assignmentCanvas, {
      points: data.map((observation, i) => [observation, state.responsibilities[i][0]]),
      xTicks: evenlySpaced(Math.floor(Math.min(...data) - 0.25), Math.ceil(Math.max(...data) + 0.25), 4),
      yTicks: [0, 0.25, 0.5, 0.75, 1],
      xTitle: "Observación xᵢ",
      yTitle: "Probabilidad φᵢ₁",
      reference: 0.5,
    });
  }

  function run() {
    const gap = separation.valueAsNumber;
    const data = generateData(gap, seed.valueAsNumber);
    const result = fit(data, initialization.value);
    currentRun = { data, result };

    const { state, history, converged } = result;
    const sweeps = history.length - 1;
    const finalBound = format(history[sweeps]);
    const endReason = converged ? "Se alcanzó la tolerancia." : "Se alcanzó el límite de iteraciones.";
    const start = initialization.value === "coincident" ? "medias coincidentes" : "medias separadas";
    status.textContent = `ELBO final de ${finalBound} nats en ${sweeps} ${sweeps === 1 ? "barrido" : "barridos"}. ${endReason} Separación ${format(gap)}, semilla ${seed.valueAsNumber}, inicio con ${start}.`;
    elboCanvas.setAttribute("aria-label", `ELBO por barrido, desde ${format(history[0])} hasta ${finalBound} nats`);

    const masses = state.means.map((_, k) => state.responsibilities.reduce((sum, row) => sum + row[k], 0));
    fillTable("cavi-componentes", state.means.map((mean, k) => [
      k + 1, format(mean, componentFormatter), format(state.variances[k], componentFormatter), format(masses[k], componentFormatter),
    ]));
    fillTable("cavi-serie", history.map((bound, i) => {
      const change = bound - history[i - 1];
      const changeFormatter = change !== 0 && Math.abs(change) < 1e-5 ? scientificFormatter : formatter;
      return [i, format(bound), i === 0 ? "—" : format(change, changeFormatter)];
    }));
    fillTable("cavi-datos", data.map((observation, i) => [i + 1, format(observation), ...state.responsibilities[i].map((probability) => format(probability))]));
    renderPlots();
  }

  separation.addEventListener("input", () => {
    separationValue.value = format(separation.valueAsNumber);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run();
  });
  panel.hidden = false;
  run();

  const observer = new ResizeObserver(renderPlots);
  observer.observe(elboCanvas);
  observer.observe(assignmentCanvas);
})();
