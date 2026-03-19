/**
 * Forest Notes — Release a note into the forest
 * Asset-based visuals; notes in localStorage; ambient sound via Web Audio API only.
 */
const SUPABASE_URL = "PASTE_YOUR_PROJECT_URL_HERE";
const SUPABASE_KEY = "PASTE_YOUR_PUBLISHABLE_OR_ANON_KEY_HERE";

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
(function () {
  'use strict';

  // --- Constants ---
  const STORAGE_KEY = 'forest-notes';
  const MAX_LENGTH = 140;

  /** Note types: flowers + image SVGs (asset paths) */
  const NOTE_TYPES = ['flower1', 'flower2', 'image5', 'image7', 'image8', 'image9', 'image10', 'image11'];
  const NOTE_ASSETS = {
    flower1: 'assets/flower-note1.svg',
    flower2: 'assets/flower-note2.svg',
    image5: 'assets/image 5.svg',
    image7: 'assets/image 7.svg',
    image8: 'assets/image 8.svg',
    image9: 'assets/image 9.svg',
    image10: 'assets/image 10.svg',
    image11: 'assets/image 11.svg'
  };

  // --- Ambient sound: tweakable parameters (volume, timing, frequency) ---
  const SOUND = {
    // Master output (keep very low)
    masterGain: 0.85,
    // Wind: soft filtered noise, airy
    wind: {
      gain: 0.028,
      lowpassFreq: 420,
      lowpassQ: 0.4,
      bufferLengthSec: 4,
      // Slow gain variation (min/max multiplier for “breathing”)
      variationMin: 0.5,
      variationMax: 1.0,
      variationCycleSec: 7
    },
    // Leaf rustle: occasional short bursts
    rustle: {
      gain: 0.012,
      minIntervalMs: 10000,
      maxIntervalMs: 22000,
      durationSec: 0.35,
      filterFreq: 1200,
      filterQ: 1.2
    },
    // Bird chirps: sparse, gentle, high soft chirps
    chirp: {
      gain: 0.008,
      minIntervalMs: 4500,
      maxIntervalMs: 11000,
      freqMin: 2200,
      freqMax: 3000,
      durationSec: 0.08
    },
    // Soft rain: gentle filtered noise, low volume
    rain: {
      gain: 0.022,
      lowpassFreq: 2800,
      highpassFreq: 400,
      bufferLengthSec: 3
    }
  };

  // --- DOM elements ---
  const noteInput = document.getElementById('noteInput');
  const releaseBtn = document.getElementById('releaseBtn');
  const charCount = document.getElementById('charCount');
  const notesContainer = document.getElementById('notesContainer');
  const noteModal = document.getElementById('noteModal');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalClose = document.getElementById('modalClose');
  const modalTitle = document.getElementById('modalTitle');
  const modalText = document.getElementById('modalText');
  const soundToggle = document.getElementById('soundToggle');
  const clearAllBtn = document.getElementById('clearAllBtn');

  // --- State ---
  let notes = [];
  let noteTypeIndex = 0; // cycle through all note types before repeating
  let audioContext = null;
  let masterGain = null;
  let windSource = null;
  let windGainMod = null;
  let windVariationTimeoutId = null;
  let rainSource = null;
  let rustleTimeoutId = null;
  let chirpTimeoutId = null;
  let isMuted = true;

  // ========== Notes (localStorage, UI) ==========

  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      notes = raw ? JSON.parse(raw) : [];
    } catch (e) {
      notes = [];
    }
  }

  function saveNotes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      console.warn('Could not save notes to localStorage.');
    }
    renderNotes();
  }

  function randomPosition() {
    return {
      x: 12 + Math.random() * 76,
      y: 12 + Math.random() * 58
    };
  }

  /** Next type in cycle (flower1 → flower2 → image5 → … → image11, then repeat). */
  function nextType() {
    const type = NOTE_TYPES[noteTypeIndex % NOTE_TYPES.length];
    noteTypeIndex += 1;
    return type;
  }

  function nextId() {
    return 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }

  function createNoteElement(note) {
    const assetPath = NOTE_ASSETS[note.type];
    if (!assetPath) return;

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'note-obj note-obj--' + note.type;
    el.style.left = note.x + '%';
    el.style.top = note.y + '%';
    el.dataset.id = note.id;
    el.setAttribute('aria-label', 'Read note');

    const img = document.createElement('img');
    img.src = assetPath;
    img.alt = '';
    el.appendChild(img);

    el.addEventListener('click', function (e) {
      e.stopPropagation();
      openModal(note);
    });

    notesContainer.appendChild(el);
  }

  function renderNotes() {
    notesContainer.innerHTML = '';
    notes.forEach(function (note) {
      createNoteElement(note);
    });
  }

  function releaseNote() {
    const text = (noteInput.value || '').trim();
    if (!text) return;

    const pos = randomPosition();
    const note = {
      id: nextId(),
      text: text,
      type: nextType(),
      x: pos.x,
      y: pos.y
    };
    notes.push(note);
    saveNotes();
    var lastEl = notesContainer.lastElementChild;
    if (lastEl) {
      lastEl.classList.add('note-obj--enter');
      lastEl.addEventListener('animationend', function removeEnter() {
        lastEl.classList.remove('note-obj--enter');
        lastEl.removeEventListener('animationend', removeEnter);
      });
    }
    noteInput.value = '';
    updateCharCount();
    releaseBtn.disabled = true;
  }

  function updateCharCount() {
    const len = (noteInput.value || '').length;
    charCount.textContent = len + ' / ' + MAX_LENGTH;
    releaseBtn.disabled = len === 0;
  }

  function clearAllNotes() {
    if (notes.length === 0) return;
    if (!confirm('Remove all notes? This cannot be undone.')) return;
    notes = [];
    saveNotes();
  }

  function openModal(note) {
    modalTitle.textContent = 'A note from the forest';
    modalText.textContent = note.text;
    noteModal.setAttribute('aria-hidden', 'false');
    noteModal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    noteModal.classList.remove('is-open');
    noteModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  // ========== Ambient sound (Web Audio API only) ==========

  function getAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioContext) audioContext = new Ctx();
    return audioContext;
  }

  /**
   * 1. Wind layer: soft filtered noise, low volume, gentle slow variation.
   * Airy, not hissy — brown-ish noise + lowpass.
   */
  function startWind(ctx) {
    if (windSource) return;
    const sr = ctx.sampleRate;
    const len = Math.floor(SOUND.wind.bufferLengthSec * sr);
    const buffer = ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.98 + (Math.random() * 2 - 1) * 0.06;
      data[i] = last;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = SOUND.wind.lowpassFreq;
    lowpass.Q.value = SOUND.wind.lowpassQ;

    const windGain = ctx.createGain();
    windGain.gain.value = SOUND.wind.gain;

    windGainMod = ctx.createGain();
    windGainMod.gain.value = SOUND.wind.variationMin;

    source.connect(lowpass);
    lowpass.connect(windGain);
    windGain.connect(windGainMod);
    windGainMod.connect(masterGain);
    source.start(0);
    windSource = source;

    // Gentle slow variation: ramp gain up and down (airy breathing)
    function scheduleVariation() {
      if (!windGainMod || !audioContext) return;
      const now = audioContext.currentTime;
      const half = SOUND.wind.variationCycleSec / 2;
      windGainMod.gain.setValueAtTime(SOUND.wind.variationMin, now);
      windGainMod.gain.linearRampToValueAtTime(SOUND.wind.variationMax, now + half);
      windGainMod.gain.linearRampToValueAtTime(SOUND.wind.variationMin, now + SOUND.wind.variationCycleSec);
      windVariationTimeoutId = setTimeout(scheduleVariation, SOUND.wind.variationCycleSec * 1000);
    }
    scheduleVariation();
  }

  /**
   * Soft rain: gentle filtered noise (highpass + lowpass), low volume.
   */
  function startRain(ctx) {
    if (rainSource) return;
    const sr = ctx.sampleRate;
    const len = Math.floor(SOUND.rain.bufferLengthSec * sr);
    const buffer = ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.08;
      data[i] = last;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = SOUND.rain.highpassFreq;
    highpass.Q.value = 0.5;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = SOUND.rain.lowpassFreq;
    lowpass.Q.value = 0.5;

    const gain = ctx.createGain();
    gain.gain.value = SOUND.rain.gain;

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(masterGain);
    source.start(0);
    rainSource = source;
  }

  /**
   * 2. Leaf rustle: occasional short soft rustling at random intervals.
   */
  function playRustle(ctx) {
    const sr = ctx.sampleRate;
    const len = Math.floor(SOUND.rustle.durationSec * sr);
    const buffer = ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.92 + (Math.random() * 2 - 1) * 0.15;
      data[i] = last;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = SOUND.rustle.filterFreq;
    filter.Q.value = SOUND.rustle.filterQ;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(SOUND.rustle.gain, now + 0.04);
    gain.gain.linearRampToValueAtTime(0, now + SOUND.rustle.durationSec);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    source.start(now);
    source.stop(now + SOUND.rustle.durationSec);
  }

  function scheduleNextRustle() {
    if (isMuted || !audioContext) return;
    const min = SOUND.rustle.minIntervalMs;
    const max = SOUND.rustle.maxIntervalMs;
    const delay = min + Math.random() * (max - min);
    rustleTimeoutId = setTimeout(function () {
      if (isMuted || !audioContext) return;
      playRustle(audioContext);
      scheduleNextRustle();
    }, delay);
  }

  /**
   * 3. Bird chirps: sparse, gentle, short high soft chirps.
   */
  function playChirp(ctx) {
    const now = ctx.currentTime;
    const freq = SOUND.chirp.freqMin + Math.random() * (SOUND.chirp.freqMax - SOUND.chirp.freqMin);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.04);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(SOUND.chirp.gain, now + 0.015);
    gain.gain.linearRampToValueAtTime(0, now + SOUND.chirp.durationSec);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + SOUND.chirp.durationSec + 0.01);
  }

  function scheduleNextChirp() {
    if (isMuted || !audioContext) return;
    const min = SOUND.chirp.minIntervalMs;
    const max = SOUND.chirp.maxIntervalMs;
    const delay = min + Math.random() * (max - min);
    chirpTimeoutId = setTimeout(function () {
      if (isMuted || !audioContext) return;
      playChirp(audioContext);
      scheduleNextChirp();
    }, delay);
  }

  function startAmbient() {
    if (isMuted) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      if (!masterGain) {
        masterGain = ctx.createGain();
        masterGain.gain.value = SOUND.masterGain;
        masterGain.connect(ctx.destination);
        startWind(ctx);
        startRain(ctx);
        scheduleNextRustle();
        scheduleNextChirp();
      }
      masterGain.gain.value = SOUND.masterGain;
      if (!rustleTimeoutId) scheduleNextRustle();
      if (!chirpTimeoutId) scheduleNextChirp();
    } catch (e) {
      console.warn('Ambient sound could not start.', e);
    }
  }

  function muteAmbient() {
    if (masterGain) masterGain.gain.value = 0;
    if (windVariationTimeoutId) {
      clearTimeout(windVariationTimeoutId);
      windVariationTimeoutId = null;
    }
    if (rustleTimeoutId) {
      clearTimeout(rustleTimeoutId);
      rustleTimeoutId = null;
    }
    if (chirpTimeoutId) {
      clearTimeout(chirpTimeoutId);
      chirpTimeoutId = null;
    }
  }

  function toggleSound() {
    isMuted = !isMuted;
    soundToggle.classList.toggle('is-muted', isMuted);
    soundToggle.setAttribute('aria-label', isMuted ? 'Turn ambient sound on' : 'Turn ambient sound off');
    if (isMuted) {
      muteAmbient();
    } else {
      startAmbient();
    }
  }

  // --- Event listeners ---
  noteInput.addEventListener('input', updateCharCount);
  noteInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      releaseNote();
    }
  });
  releaseBtn.addEventListener('click', releaseNote);
  clearAllBtn.addEventListener('click', clearAllNotes);

  modalBackdrop.addEventListener('click', closeModal);
  modalClose.addEventListener('click', closeModal);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && noteModal.classList.contains('is-open')) closeModal();
  });

  soundToggle.addEventListener('click', toggleSound);

  // --- Init ---
  loadNotes();
  renderNotes();
  updateCharCount();
  soundToggle.classList.add('is-muted');
})();
async function dbCreateNote(body, visualType) {
  const { data, error } = await supabase
    .from("notes")
    .insert([{ body, visual_type: visualType }])
    .select()
    .single();

  if (error) {
    console.error("Create note failed:", error);
    throw error;
  }

  return data;
}

async function dbLoadNotes() {
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("notes")
    .select("id, visual_type, created_at")
    .gt("expires_at", now);

  if (error) {
    console.error("Load notes failed:", error);
    return [];
  }

  return data || [];
}

async function dbOpenNote(noteId) {
  const { data, error } = await supabase.rpc("open_note", {
    note_id: noteId
  });

  if (error) {
    console.error("Open note failed:", error);
    return null;
  }

  if (!data || data.length === 0) {
    return null;
  }

  return data[0];
}
const visualTypes = ["flower1", "flower2" , "image5", "image7", "image8", "image9", "image10", "image11"];
const visualType =
  visualTypes[Math.floor(Math.random() * visualTypes.length)];

await dbCreateNote(noteText, visualType);
const notes = await dbLoadNotes();
renderNotes(notes);

const notes = await dbLoadNotes();
renderNotes(notes);

const opened = await dbOpenNote(noteId);

if (!opened) {
  alert("This note was already opened or has expired.");
  const freshNotes = await dbLoadNotes();
  renderNotes(freshNotes);
  return;
}

showNoteModal(opened.body);
const freshNotes = await dbLoadNotes();
renderNotes(freshNotes);

const noteAssetMap = {
  flower1: "./assets/flower-note1.svg",
  flower2: "./assets/flower-note2.svg",
  image5: "./assets/image 5.svg",
  image7: "./assets/image 7.svg",
  image8: "./assets/image 8.svg",
  image9: "./assets/image 9.svg",
  image10: "./assets/image 10.svg",
  image11: "./assets/image 11.svg"
};