// Every sound in Current Seam is synthesised with WebAudio at the moment it
// is needed: no audio files, no network, and nothing plays before the
// player's first input. M toggles mute; the game is fully playable silent.

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  ensureStarted() {
    if (this.context) {
      if (this.context.state === "suspended") this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(frequency, seconds, type = "sine", volume = 0.2, slideTo = null) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  noiseBurst(seconds, volume = 0.18, filterHz = 900) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterHz;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
  }

  castWhoosh() {
    this.noiseBurst(0.28, 0.12, 1400);
  }

  flyLands() {
    this.noiseBurst(0.12, 0.1, 700);
    this.tone(320, 0.12, "sine", 0.06, 180);
  }

  biteAlert() {
    this.tone(880, 0.1, "triangle", 0.16);
    setTimeout(() => this.tone(1174, 0.14, "triangle", 0.16), 90);
  }

  hookSet() {
    this.noiseBurst(0.16, 0.2, 1100);
    this.tone(220, 0.16, "triangle", 0.12, 330);
  }

  reelClick() {
    this.noiseBurst(0.03, 0.05, 2600);
  }

  fishSplash(big = false) {
    this.noiseBurst(big ? 0.4 : 0.22, big ? 0.26 : 0.15, 620);
  }

  lineSnaps() {
    this.tone(1400, 0.18, "square", 0.08, 240);
    this.noiseBurst(0.1, 0.14, 2000);
  }

  catchLanded() {
    this.fishSplash(true);
    this.tone(523, 0.14, "triangle", 0.14);
    setTimeout(() => this.tone(659, 0.14, "triangle", 0.14), 110);
    setTimeout(() => this.tone(784, 0.22, "triangle", 0.16), 220);
  }

  coinSpent() {
    this.tone(988, 0.09, "square", 0.05);
    setTimeout(() => this.tone(1319, 0.13, "square", 0.05), 70);
  }

  dayEnds() {
    this.tone(392, 0.3, "triangle", 0.12);
    setTimeout(() => this.tone(330, 0.42, "triangle", 0.12), 260);
  }
}
