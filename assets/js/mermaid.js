// Render each diagram independently using the locally bundled module.
(() => {
  "use strict";
  const script = document.currentScript;
  const diagrams = Array.from(document.querySelectorAll("pre.mermaid"), (element) => ({ element, source: element.textContent }));
  if (!diagrams.length || !script) return;
  const messages = {
    invalid: script.dataset.diagramError || "This diagram could not be rendered. Its source is shown below.",
    unavailable: script.dataset.diagramLoadError || "The diagram library could not be loaded. Its source is shown below."
  };
  function showError(diagram, message) {
    diagram.element.textContent = diagram.source;
    diagram.element.dataset.renderState = "error";
    const notice = document.createElement("p");
    notice.className = "mermaid-error";
    notice.setAttribute("role", "status");
    notice.textContent = message;
    diagram.element.before(notice);
  }
  Promise.all([import(script.dataset.mermaidUrl), document.fonts ? document.fonts.ready : Promise.resolve()])
    .then(async ([module]) => {
      const mermaid = module.default || module;
      mermaid.initialize({ startOnLoad: false, securityLevel: "strict", suppressErrorRendering: true, theme: "default", layout: "dagre", look: "classic", fontFamily: getComputedStyle(document.body).fontFamily });
      let id = 0;
      for (const diagram of diagrams) {
        diagram.element.dataset.renderState = "loading";
        try {
          const result = await mermaid.render("leafy-mermaid-" + id++, diagram.source);
          diagram.element.innerHTML = result.svg;
          diagram.element.dataset.renderState = "ready";
          if (result.bindFunctions) result.bindFunctions(diagram.element);
        } catch (error) {
          showError(diagram, messages.invalid);
          console.warn("Leafy: could not render a Mermaid diagram.", error);
        }
      }
    })
    .catch((error) => {
      diagrams.forEach((diagram) => showError(diagram, messages.unavailable));
      console.warn("Leafy: could not load Mermaid.", error);
    });
})();
