// Without JavaScript the notice remains fully readable and wraps normally.
document.querySelectorAll(".google-partner-note").forEach((note) => {
  const text = note.querySelector(".google-partner-seo-notice");
  const toggle = note.querySelector(".google-partner-note__toggle");

  function fit() {
    if (toggle.getAttribute("aria-expanded") === "true") return;
    // Ignore the extra space after the last word used for the scroll fade.
    const inset = parseFloat(getComputedStyle(text).paddingInlineEnd) || 0;
    toggle.hidden = text.scrollWidth - inset <= note.clientWidth;
  }

  toggle.addEventListener("click", () => {
    const expand = toggle.getAttribute("aria-expanded") !== "true";
    note.classList.toggle("is-compact", !expand);
    toggle.setAttribute("aria-expanded", String(expand));
    text.scrollLeft = 0;
    if (!expand) fit();
  });

  note.classList.add("is-compact");
  fit();
  if (document.fonts) document.fonts.ready.then(fit);
  if ("ResizeObserver" in window) new ResizeObserver(() => requestAnimationFrame(fit)).observe(note);
  else window.addEventListener("resize", fit);
});
