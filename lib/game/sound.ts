import { loadSound } from "./storage";

// Пентатоника: любые ноты подряд звучат складно, поэтому партия превращается в мелодию.
const NOTES = [262, 294, 330, 392, 440, 523, 587, 659, 784];

let context: AudioContext | null = null;

function play(frequency: number, delay = 0, length = 0.28, type: OscillatorType = "triangle") {
  if (!loadSound()) return;
  try {
    context ??= new AudioContext();
    void context.resume();
    const start = context.currentTime + delay;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = type;
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.16, start + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + length);
  } catch {
    // Звук недоступен: игра работает и без него.
  }
}

export const playDigit = (digit: number) => play(NOTES[digit - 1]);
export const playMistake = () => play(110, 0, 0.3, "sawtooth");
export const playLine = () => [3, 5, 7].forEach((n, i) => play(NOTES[n], 0.08 + i * 0.07));
export const playWin = () => NOTES.forEach((note, i) => play(note, i * 0.09, 0.5));
export const playTick = () => play(NOTES[4], 0, 0.16);
export const playStart = () => play(NOTES[8], 0, 0.6);
export const playLose = () => [4, 2, 0].forEach((n, i) => play(NOTES[n], i * 0.18, 0.4));
