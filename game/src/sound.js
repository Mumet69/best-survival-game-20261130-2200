// sound.js — the Hollow's small voice: WebAudio blips, no assets.
// Every sound is synthesised at play time, so the game loads nothing.

export function makeSound() {
  const s = { ctx: null, enabled: true };
  return s;
}

function ensure(s) {
  if (s.ctx) return s.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    s.ctx = new AC();
  } catch {
    s.ctx = null;
  }
  return s.ctx;
}

/** Unlock audio on the first user gesture (browsers require one). */
export function unlockSound(s) {
  const ctx = ensure(s);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(s, freq, dur, type, vol, slideTo) {
  if (!s.enabled) return;
  const ctx = ensure(s);
  if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

export const sfx = {
  chop(s) { tone(s, 180, 0.09, 'triangle', 0.12, 90); },
  gather(s) { tone(s, 520, 0.12, 'sine', 0.09, 780); },
  craft(s) { tone(s, 340, 0.1, 'square', 0.05, 510); tone(s, 680, 0.14, 'sine', 0.06, 680); },
  hurt(s) { tone(s, 140, 0.22, 'sawtooth', 0.1, 60); },
  wolfDie(s) { tone(s, 320, 0.3, 'sawtooth', 0.07, 70); },
  eat(s) { tone(s, 440, 0.08, 'sine', 0.08, 660); },
  dawn(s) { tone(s, 262, 0.5, 'sine', 0.06, 392); tone(s, 392, 0.6, 'sine', 0.05, 523); },
  night(s) { tone(s, 98, 0.7, 'triangle', 0.07, 65); },
};
