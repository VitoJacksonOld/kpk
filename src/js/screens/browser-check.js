// ---------- у правильному браузері? ----------
(function () {
  const ua = navigator.userAgent,
    ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    and = /Android/.test(ua),
    url = location.href.split("#")[0];
  const ok = !!navigator.bluetooth;
  $("platOk").hidden = !ok;
  $("platAsk").hidden = ok;
  $("platBf").href = "bluefy://open?url=" + encodeURIComponent(url);
  $("platCr").href =
    "intent://" +
    url.replace(/^https?:\/\//, "") +
    "#Intent;scheme=" +
    (location.protocol === "http:" ? "http" : "https") +
    ";package=com.android.chrome;end";
  const show = w => {
    $("platIosBox").hidden = w !== "ios";
    $("platAndBox").hidden = w !== "and";
    $("platIos").classList.toggle("am", w === "ios");
    $("platAnd").classList.toggle("am", w === "and");
  };
  $("platIos").onclick = () => show("ios");
  $("platAnd").onclick = () => show("and");
  if (!ok) show(ios ? "ios" : and ? "and" : "");
  const cp = async () => {
    try {
      await navigator.clipboard.writeText(url);
      alert("Посилання скопійовано");
    } catch {
      prompt("Скопіюй посилання:", url);
    }
  };
  $("platCp1").onclick = $("platCp2").onclick = cp;
})();
