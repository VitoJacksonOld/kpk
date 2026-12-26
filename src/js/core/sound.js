// ---------- звук ----------
let ac = null;
const unlock = () => {
  try {
    ac ||= new AudioContext();
    ac.state === "suspended" && ac.resume();
  } catch {}
};
addEventListener("pointerdown", unlock);
function tone(f, d, type = "square", v = 0.06, at = 0) {
  if (!ac || simQuiet) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime + at;
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + d + 0.02);
}
const click = () => tone(2200 + Math.random() * 800, 0.012, "square", 0.05);
function deathTone() {
  if (!ac || simQuiet) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime;
  o.type = "square";
  o.frequency.value = 1800;
  g.gain.setValueAtTime(0.06, t);
  g.gain.setValueAtTime(0.06, t + 9.8);
  g.gain.linearRampToValueAtTime(0, t + 10);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 10.05);
}
const reviveTone = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "square", 0.05, i * 0.15));
const findTone = () => [880, 1175, 1568].forEach((f, i) => tone(f, 0.1, "sine", 0.05, i * 0.12));
