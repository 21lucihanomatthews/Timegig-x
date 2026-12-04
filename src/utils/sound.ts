let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function unlockAudioContext(): void {
  try {
    getAudioContext();
  } catch {
    // Ignore audio unlock errors
  }
}

export function playClickSound(enabled = true): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(680, now);
    oscillator.frequency.exponentialRampToValueAtTime(340, now + 0.045);

    gainNode.gain.setValueAtTime(0.08, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.06);
  } catch {
    // Ignore audio errors if blocked by browser
  }
}

export function playApplicantAlertSound(enabled = true): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, duration: 0.12 },
      { freq: 1174.66, start: 0.11, duration: 0.2 },
    ];

    notes.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    });
  } catch {
    // Ignore audio errors if blocked by browser
  }
}

export function playCelebrationSound(enabled = true): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, start: 0, duration: 0.14 },
      { freq: 659.25, start: 0.09, duration: 0.14 },
      { freq: 783.99, start: 0.18, duration: 0.16 },
      { freq: 1046.5, start: 0.27, duration: 0.3 },
    ];

    notes.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.12, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    });
  } catch {
    // Ignore audio errors if blocked by browser
  }
}

let alarmIntervalId: number | null = null;
let isAlarmRinging = false;

export function startViewingAlarmSound(): void {
  if (isAlarmRinging) return;
  isAlarmRinging = true;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const playBeep = (freq: number, duration: number, delay: number) => {
      try {
        const audio = getAudioContext();
        if (!audio || !isAlarmRinging) return;
        const now = audio.currentTime + delay;
        const osc = audio.createOscillator();
        const gain = audio.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.22, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.connect(gain);
        gain.connect(audio.destination);

        osc.start(now);
        osc.stop(now + duration + 0.01);
      } catch {
        // ignore audio errors
      }
    };

    const ringBeepCycle = () => {
      if (!isAlarmRinging) return;
      playBeep(880, 0.09, 0);
      playBeep(1174.66, 0.09, 0.12);
      playBeep(880, 0.09, 0.24);
      playBeep(1174.66, 0.16, 0.36);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([220, 90, 220, 90, 220, 350]);
        } catch {
          // ignore vibrate error
        }
      }
    };

    ringBeepCycle();
    alarmIntervalId = window.setInterval(ringBeepCycle, 1100);
  } catch {
    // Ignore audio errors if blocked by browser
  }
}

export function stopViewingAlarmSound(): void {
  isAlarmRinging = false;
  if (alarmIntervalId !== null) {
    clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
}

export function isViewingAlarmPlaying(): boolean {
  return isAlarmRinging;
}

const FEMALE_VOICE_PATTERNS = [
  'google uk english female',
  'google us english',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'serena',
  'allison',
  'ava',
  'susan',
  'zira',
  'hazel',
  'libby',
  'sonia',
  'aria',
  'jenny',
  'emma',
  'natasha',
  'veena',
  'kate',
  'amy',
  'joanna',
  'kendra',
  'salli',
  'kimberly',
  'ivy',
  'female',
  'woman',
];

function pickFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  for (const pattern of FEMALE_VOICE_PATTERNS) {
    const match = pool.find((v) => v.name.toLowerCase().includes(pattern));
    if (match) return match;
  }

  for (const pattern of FEMALE_VOICE_PATTERNS) {
    const match = voices.find((v) => v.name.toLowerCase().includes(pattern));
    if (match) return match;
  }

  return pool[0] || voices[0] || null;
}

export function primeSpeechVoices(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  } catch {
    // Ignore speech priming errors
  }
}

export function speakFemaleVoice(text: string, enabled = true): void {
  if (!enabled) return;
  const trimmed = text.trim();
  if (!trimmed) return;
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    const doSpeak = () => {
      try {
        const voices = synth.getVoices();
        const selectedVoice = pickFemaleVoice(voices);
        const utterance = new SpeechSynthesisUtterance(trimmed);
        if (selectedVoice) {
          utterance.voice = selectedVoice;
          utterance.lang = selectedVoice.lang || 'en-US';
        } else {
          utterance.lang = 'en-US';
        }
        utterance.rate = 0.98;
        utterance.pitch = 1.14;
        utterance.volume = 1;

        synth.cancel();
        synth.speak(utterance);
      } catch {
        // Ignore speech synthesis errors
      }
    };

    const existingVoices = synth.getVoices();
    if (existingVoices.length > 0) {
      doSpeak();
      return;
    }

    let spoken = false;
    const triggerOnce = () => {
      if (spoken) return;
      spoken = true;
      synth.removeEventListener('voiceschanged', triggerOnce);
      doSpeak();
    };

    synth.addEventListener('voiceschanged', triggerOnce);
    window.setTimeout(triggerOnce, 300);
  } catch {
    // Ignore speech synthesis errors
  }
}

