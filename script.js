/**
 * Forest Notes — Release your thoughts into the jungle
 * Handles: note input, release, storage, modal, and ambient sound.
 */

(function () {
  'use strict';

  // --- Constants ---
  const STORAGE_KEY = 'forest-notes';
  const MAX_LENGTH = 140;
  const TYPES = ['leaf', 'flower', 'bird'];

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

  // --- State ---
  let notes = [];
  let audioContext = null;
  let ambientGain = null;
  let isMuted = true;

  /**
   * Load notes from localStorage.
   * Each note: { id, text, type, x, y }
   */
  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      notes = raw ? JSON.parse(raw) : [];
    } catch (e) {
      notes = [];
    }
  }

  /**
   * Save notes to localStorage and re-render note objects.
   */
  function saveNotes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      console.warn('Could not save notes to localStorage.');
    }
    renderNotes();
  }

  /**
   * Generate a random position for a new note (percent-based, keeps it in view).
   */
  function randomPosition() {
    return {
      x: 8 + Math.random() * 84,
      y: 12 + Math.random() * 70
    };
  }

  /**
   * Pick a random type: leaf, flower, or bird.
   */
  function randomType() {
    return TYPES[Math.floor(Math.random() * TYPES.length)];
  }

  /**
   * Create a unique id for a note.
   */
  function nextId() {
    return 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }

  /**
   * Create one note object element and add it to the scene.
   */
  function createNoteElement(note) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'note-obj note-obj--' + note.type;
    el.style.left = note.x + '%';
    el.style.top = note.y + '%';
    el.dataset.id = note.id;
    el.setAttribute('aria-label', 'Read note');
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      openModal(note);
    });
    notesContainer.appendChild(el);
  }

  /**
   * Render all stored notes as objects in the jungle.
   */
  function renderNotes() {
    notesContainer.innerHTML = '';
    notes.forEach(function (note) {
      createNoteElement(note);
    });
  }

  /**
   * Release a new note: validate, store, then add to scene.
   */
  function releaseNote() {
    const text = (noteInput.value || '').trim();
    if (!text) return;

    const pos = randomPosition();
    const note = {
      id: nextId(),
      text: text,
      type: randomType(),
      x: pos.x,
      y: pos.y
    };
    notes.push(note);
    saveNotes();
    noteInput.value = '';
    updateCharCount();
    releaseBtn.disabled = true;
  }

  /**
   * Update the character count display.
   */
  function updateCharCount() {
    const len = (noteInput.value || '').length;
    charCount.textContent = len + ' / ' + MAX_LENGTH;
    releaseBtn.disabled = len === 0;
  }

  /**
   * Open the modal and show the note text.
   */
  function openModal(note) {
    modalTitle.textContent = 'A note from the forest';
    modalText.textContent = note.text;
    noteModal.setAttribute('aria-hidden', 'false');
    noteModal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  /**
   * Close the modal.
   */
  function closeModal() {
    noteModal.classList.remove('is-open');
    noteModal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  /**
   * Start ambient sound (simple, soothing tone).
   */
  function startAmbient() {
    if (isMuted || !window.AudioContext && !window.webkitAudioContext) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioContext = audioContext || new Ctx();
      if (ambientGain) {
        ambientGain.gain.value = 0.08;
        return;
      }
      const gain = audioContext.createGain();
      gain.gain.value = 0.08;
      gain.connect(audioContext.destination);
      ambientGain = gain;
      const osc = audioContext.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 110;
      osc.connect(gain);
      osc.start(0);
      const osc2 = audioContext.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 164;
      osc2.connect(gain);
      osc2.start(0);
    } catch (e) {
      console.warn('Ambient sound could not start.', e);
    }
  }

  /**
   * Mute ambient sound.
   */
  function muteAmbient() {
    if (ambientGain) ambientGain.gain.value = 0;
  }

  /**
   * Toggle sound on/off and update button state.
   */
  function toggleSound() {
    isMuted = !isMuted;
    soundToggle.classList.toggle('is-muted', isMuted);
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
