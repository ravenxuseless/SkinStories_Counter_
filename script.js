const STORAGE_KEY = "skinStoriesCounter.v1";
const SOUND_ENABLED_KEY = "skinStoriesCounter.soundEnabled.v1";

const SOUND_MANIFEST_URL = "sounds/manifest.json";
let soundFiles = null;

function loadSoundEnabled() {
  try {
    const raw = localStorage.getItem(SOUND_ENABLED_KEY);
    if (raw === null) return true;
    return raw === "true";
  } catch {
    return true;
  }
}

function saveSoundEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_ENABLED_KEY, String(Boolean(enabled)));
  } catch {
  }
}

async function loadSoundFiles() {
  if (Array.isArray(soundFiles)) return soundFiles;
  try {
    const res = await fetch(SOUND_MANIFEST_URL, { cache: "no-store" });
    if (!res.ok) throw new Error("manifest fetch failed");
    const data = await res.json();
    const files = Array.isArray(data?.files) ? data.files.filter((f) => typeof f === "string" && f.trim().length > 0) : [];
    soundFiles = files;
    return soundFiles;
  } catch {
    try {
      const el = document.getElementById("sound-manifest");
      const raw = el?.textContent;
      const data = raw ? JSON.parse(raw) : null;
      const files = Array.isArray(data?.files) ? data.files.filter((f) => typeof f === "string" && f.trim().length > 0) : [];
      soundFiles = files;
      return soundFiles;
    } catch {
      soundFiles = [];
      return soundFiles;
    }
  }
}

function pickRandom(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const idx = Math.floor(Math.random() * list.length);
  return list[idx];
}

function playAudioWithMaxDuration(audio, maxMs) {
  let timeoutId = null;

  const cleanup = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    audio.removeEventListener("ended", cleanup);
    audio.removeEventListener("pause", cleanup);
  };

  timeoutId = setTimeout(() => {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
    }
    cleanup();
  }, maxMs);

  audio.addEventListener("ended", cleanup);
  audio.addEventListener("pause", cleanup);

  return audio.play();
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { inCount: 0, outCount: 0 };
    const parsed = JSON.parse(raw);
    return {
      inCount: Number.isFinite(parsed?.inCount) ? parsed.inCount : 0,
      outCount: Number.isFinite(parsed?.outCount) ? parsed.outCount : 0,
    };
  } catch {
    return { inCount: 0, outCount: 0 };
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatNumber(n) {
  return String(Math.max(0, Math.trunc(n)));
}

const els = {
  countIn: document.getElementById("count-in"),
  countOut: document.getElementById("count-out"),
  btnInPlus1: document.getElementById("btn-in-plus1"),
  btnInMinus1: document.getElementById("btn-in-minus1"),
  btnInPlus5: document.getElementById("btn-in-plus5"),
  btnInMinus5: document.getElementById("btn-in-minus5"),
  btnOutPlus1: document.getElementById("btn-out-plus1"),
  btnOutMinus1: document.getElementById("btn-out-minus1"),
  btnOutPlus5: document.getElementById("btn-out-plus5"),
  btnOutMinus5: document.getElementById("btn-out-minus5"),
  btnSoundToggle: document.getElementById("btn-sound-toggle"),
  btnDownload: document.getElementById("btn-download"),
  captureArea: document.getElementById("capture-area"),
};

let state = loadState();
let soundEnabled = loadSoundEnabled();

function render() {
  els.countIn.textContent = formatNumber(state.inCount);
  els.countOut.textContent = formatNumber(state.outCount);
  if (els.btnSoundToggle) {
    els.btnSoundToggle.textContent = soundEnabled
      ? "Sound: An (Sounds können peinlich sein ;) )"
      : "Sound: Aus (Sounds können peinlich sein ;) )";
  }
}

async function playMilestoneSoundIfNeeded(prevInCount, nextInCount) {
  if (!soundEnabled) return;
  if (nextInCount <= 0) return;
  if (nextInCount === prevInCount) return;

  const prev = Math.max(0, Math.trunc(prevInCount));
  const next = Math.max(0, Math.trunc(nextInCount));
  const start = Math.min(prev, next);
  const end = Math.max(prev, next);

  let crossed = false;
  for (let m = 50; m <= end; m += 50) {
    if (m > start && m <= end) {
      crossed = true;
      break;
    }
  }

  if (!crossed) return;

  const files = await loadSoundFiles();
  const picked = pickRandom(files);
  if (!picked) return;

  const audio = new Audio(`sounds/${picked}`);
  audio.volume = 1.0;

  try {
    await playAudioWithMaxDuration(audio, 5000);
  } catch {
  }
}

function clampNonNegativeInt(n) {
  return Math.max(0, Math.trunc(n));
}

async function updateInCount(delta) {
  const prev = state.inCount;
  state.inCount = clampNonNegativeInt(state.inCount + delta);
  saveState(state);
  render();
  if (delta > 0) {
    await playMilestoneSoundIfNeeded(prev, state.inCount);
  }
}

function updateOutCount(delta) {
  state.outCount = clampNonNegativeInt(state.outCount + delta);
  saveState(state);
  render();
}

els.btnInPlus1.addEventListener("click", () => updateInCount(1));
els.btnInMinus1.addEventListener("click", () => updateInCount(-1));
els.btnInPlus5.addEventListener("click", () => updateInCount(5));
els.btnInMinus5.addEventListener("click", () => updateInCount(-5));

els.btnOutPlus1.addEventListener("click", () => updateOutCount(1));
els.btnOutMinus1.addEventListener("click", () => updateOutCount(-1));
els.btnOutPlus5.addEventListener("click", () => updateOutCount(5));
els.btnOutMinus5.addEventListener("click", () => updateOutCount(-5));

if (els.btnSoundToggle) {
  els.btnSoundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    saveSoundEnabled(soundEnabled);
    render();
  });
}

els.btnDownload.addEventListener("click", async () => {
  if (typeof html2canvas !== "function") return;

  const canvas = await html2canvas(els.captureArea, {
    backgroundColor: "#0b0b10",
    scale: Math.min(2, window.devicePixelRatio || 1),
  });

  const link = document.createElement("a");
  const stamp = new Date().toISOString().replaceAll(":", "-").slice(0, 19);
  link.download = `skin-stories-counter_${stamp}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
});

render();
