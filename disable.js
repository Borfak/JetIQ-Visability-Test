(() => {
  "use strict";

  // Save the browser's focus check before changing what this page can read.
  const hasBrowserFocus = document.hasFocus.bind(document);
  for (const [name, value] of [
    ["hidden", false],
    ["visibilityState", "visible"],
    ["webkitHidden", false],
    ["webkitVisibilityState", "visible"],
  ]) {
    if (name in document) {
      Object.defineProperty(document, name, { configurable: true, get: () => value });
    }
  }
  Object.defineProperty(document, "hasFocus", {
    configurable: true,
    writable: true,
    value: () => true,
  });

  const stop = (event) => event.stopImmediatePropagation();
  for (const type of ["visibilitychange", "webkitvisibilitychange"]) {
    window.addEventListener(type, stop, true);
  }

  // Chromium also blurs the active input on window deactivation. Normal
  // focus transfers between controls must still reach the form's handlers.
  let suspendedControl = null;
  function handleFocus(event) {
    if (event.target === window || event.target === document) {
      stop(event);
      return;
    }
    if (event.type === "blur" || event.type === "focusout") {
      if (!hasBrowserFocus() && event.target === document.activeElement) {
        suspendedControl = event.target;
        stop(event);
      }
      return;
    }
    if (suspendedControl === event.target && event.relatedTarget === null) {
      stop(event);
    }
    if (event.type === "focusin") suspendedControl = null;
  }
  for (const type of ["blur", "focusout", "focus", "focusin"]) {
    window.addEventListener(type, handleFocus, true);
  }

  // Keep the native clipboard, including cut/copy inside editable controls.
  for (const type of ["selectstart", "contextmenu", "copy"]) {
    window.addEventListener(type, stop, true);
  }
})();
