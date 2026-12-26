// офлайн: кеш КПК, див. src/sw.js
if ("serviceWorker" in navigator && location.protocol !== "file:")
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
