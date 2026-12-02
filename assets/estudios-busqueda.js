document.addEventListener("DOMContentLoaded", () => {
  const search = document.querySelector("#quarto-search .aa-Autocomplete");
  const button = search?.querySelector(".aa-DetachedSearchButton");
  if (button) {
    search.setAttribute("aria-label", "Búsqueda de Quarto");
    button.setAttribute("aria-label", "Buscar en el portafolio");
  }
});

document.addEventListener("focusin", ({ target }) => {
  if (target.matches(".aa-DetachedOverlay input.aa-Input")) {
    target.setAttribute("aria-label", "Buscar en el portafolio");
    target.placeholder = "Buscar";
  }
});
