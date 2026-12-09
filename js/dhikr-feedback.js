// Tap feedback shared by the dhikr counter and the Tasbih tool (2.10.0): a soft Web Audio
// pop (mutable, remembered) and a light haptic.
const SOUND_KEY = "istiqamah.dhikrSound";
let audio = null;

export const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; } };
export function setSound(on) { try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch {} }

// A short soft "pop", made with Web Audio so no sound file is needed.
export function pop(final = false) {
  if (!soundOn()) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const now = audio.currentTime, notes = final ? [660, 880] : [520];
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), at = now + i * 0.12;
      o.type = "sine"; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 0.55, at + 0.09);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(final ? 0.16 : 0.12, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + (final ? 0.35 : 0.1));
      o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.4);
    });
  } catch {}
}
// Light haptic: the native Haptics plugin when the app has it, otherwise the web vibration API.
export function haptic(final = false) {
  try {
    const h = globalThis.Capacitor?.Plugins?.Haptics;
    if (h?.impact) return final ? h.notification?.({ type: "SUCCESS" }) ?? h.impact({ style: "MEDIUM" }) : h.impact({ style: "LIGHT" });
  } catch {}
  navigator.vibrate?.(final ? [20, 40, 20] : 15);
}

