/** A soft shop-door bell, made in the browser so there is no sound file to load. */

/** Overtones of a small brass bell: pitch ratio, loudness, seconds to fade. */
const overtones = [
  [1, 1, 1.3],
  [2.01, 0.3, 0.8],
  [2.76, 0.18, 0.5],
  [5.4, 0.05, 0.2],
] as const;
/** Two light rings, "reng reng": start in seconds, pitch in hertz, loudness. */
const strikes = [
  [0, 1568, 1],
  [0.09, 2093, 0.55],
  [0.34, 1568, 0.7],
  [0.43, 2093, 0.4],
] as const;
const volume = 0.05;

export function scheduleChime(context: BaseAudioContext) {
  const start = context.currentTime + 0.02;
  let last: OscillatorNode | undefined;
  for (const [at, pitch, loudness] of strikes)
    for (const [ratio, share, fade] of overtones) {
      const tone = context.createOscillator();
      const gain = context.createGain();
      const begin = start + at;
      tone.frequency.value = pitch * ratio;
      gain.gain.setValueAtTime(0, begin);
      gain.gain.linearRampToValueAtTime(
        volume * loudness * share,
        begin + 0.006,
      );
      gain.gain.exponentialRampToValueAtTime(0.00001, begin + fade);
      tone.connect(gain).connect(context.destination);
      tone.start(begin);
      tone.stop(begin + fade);
      if (ratio === 1) last = tone;
    }
  return last;
}

let context: AudioContext | undefined;

/** Call while handling a press: browsers allow sound only from then on. */
export function readyChime() {
  try {
    context ??= new AudioContext();
    void context.resume().catch(() => {});
  } catch {
    // No sound here. Nothing depends on it.
  }
}

/** Rings once, or stays silent where the browser does not allow sound. */
export async function chime() {
  const current = context;
  if (!current) return;
  const asked = Date.now();
  try {
    await current.resume();
    // Allowed only much later: the moment has passed.
    if (Date.now() - asked > 1000 || current !== context) return;
    context = undefined;
    const last = scheduleChime(current);
    if (last) last.onended = () => void current.close();
  } catch {
    // As above.
  }
}
