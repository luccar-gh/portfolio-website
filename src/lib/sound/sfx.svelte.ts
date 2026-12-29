/**
 * Sound: a tiny chip synth on Web Audio. No files, nothing loads until the first click.
 * Square and triangle waves with short envelopes, like an 8-bit console.
 * With a mouse it is on by default and quiet; under a finger it is off until the speaker
 * in the nav is tapped. That button (or M) toggles it, and the choice is remembered.
 */
const KEY = 'luccar:sound';
/** a finger's choice has its own key: the first one dates from when phones began with it on */
const TOUCH_KEY = 'luccar:sound-touch';

/** C major pentatonic, one note per palette: clicking through them plays a phrase.
 * Negativ, the secret sixth, ends it an octave up */
const PALETTE_NOTES = [523.25, 659.25, 783.99, 880, 1046.5, 1318.51];

export type Sound =
	| 'tap'
	| 'palette'
	| 'stamp'
	| 'step'
	| 'open'
	| 'close'
	| 'on'
	| 'off'
	| 'slap'
	| 'peel'
	| 'acid'
	| 'blip';

/** a phone or a tablet: a finger and no mouse */
const byTouch = () => matchMedia('(hover: none) and (pointer: coarse)').matches;

class Sfx {
	on = $state(true);
	/** false in the prerendered page, which cannot know if a finger or a mouse will read it */
	known = $state(false);
	private ctx?: AudioContext;
	private out?: GainNode;

	/*
	 * Off by default under a finger (Carlos, 27 Dec 2026). An iPhone on silent mutes a page,
	 * and Safari does not tell the page, so a button that began on could be lying. Off, one
	 * tap turns it on and it is always heard.
	 */
	/** Read the saved choice. Call after mount. */
	load() {
		const touch = byTouch();
		this.on = !touch;
		try {
			const saved = localStorage.getItem(touch ? TOUCH_KEY : KEY);
			if (saved) this.on = saved === 'on';
		} catch {
			/* private mode: keep the default */
		}
		this.known = true;
	}

	set(value: boolean) {
		this.on = value;
		try {
			localStorage.setItem(byTouch() ? TOUCH_KEY : KEY, value ? 'on' : 'off');
		} catch {
			/* ignore */
		}
		if (value) this.play('on');
		else if (byTouch()) this.drop(); // and the visitor's own music may go on
	}

	toggle() {
		this.set(!this.on);
	}

	private waking = false;

	/*
	 * A phone takes the audio away when it locks, changes app or gets a call, and Safari may
	 * never give it back to the same context: it stays "interrupted", or says it runs and
	 * is silent. So it is let go then, and the next tap opens a new one.
	 */
	private drop() {
		const old = this.ctx;
		this.ctx = this.out = undefined;
		if (old && old.state !== 'closed') void old.close().catch(() => {});
		this.session('auto');
	}

	/**
	 * Let go of the audio while the page is hidden, and open it ahead of the first sound, in
	 * a quiet moment after the first click or key (a mouse's only: a phone opens it in the
	 * tap). Call after mount; returns the cleanup.
	 */
	watch() {
		const hide = () => document.visibilityState === 'hidden' && this.drop();
		document.addEventListener('visibilitychange', hide);
		const ready = () => {
			if (byTouch()) return;
			this.quiet(() => {
				if (this.on && !this.ctx) this.open(0.09);
			});
		};
		addEventListener('pointerdown', ready, { once: true, capture: true });
		addEventListener('keydown', ready, { once: true, capture: true });
		return () => {
			document.removeEventListener('visibilitychange', hide);
			removeEventListener('pointerdown', ready, { capture: true });
			removeEventListener('keydown', ready, { capture: true });
			this.drop();
		};
	}

	/** until when the page asked for no audio work: something of its own is moving */
	private heldUntil = 0;

	/** the page has a move of its own for `ms` (the card peeling off, Kai coming in) */
	hold(ms: number) {
		this.heldUntil = Math.max(this.heldUntil, performance.now() + ms);
	}

	/**
	 * When the page has a moment: never while the chat behind the ruler glides open or shut
	 * (side-moving on the root), nor while the card is up or just peeled off (facade, hold),
	 * where opening the device, 100 ms and more, would stop the move for as long (measured
	 * at the card's reveal, 29 Dec 2026). `late` says it had to wait for one.
	 */
	private quiet(then: (late: boolean) => void, late = false) {
		const root = document.documentElement;
		const moving = () =>
			root.classList.contains('side-moving') ||
			root.classList.contains('facade') ||
			performance.now() < this.heldUntil;
		// asked before a glide began and run once it has: the glide is checked again then
		const run = () => (moving() ? setTimeout(() => this.quiet(then, true), 120) : then(late));
		if (moving()) setTimeout(() => this.quiet(then, true), 120);
		else if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 600 });
		else setTimeout(run, 0);
	}

	/*
	 * Opening the audio device is slow (tens of ms, more on a busy machine) and used to
	 * happen inside the first click, so the first palette change stuttered. Now the
	 * first sound opens it after the next frame has painted, then plays: a few ms late,
	 * and the page never waits for it.
	 */
	private audio(): AudioContext | undefined {
		if (typeof window === 'undefined' || !('AudioContext' in window)) return;
		// browsers only allow sound after a gesture; never try before one
		if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
		if (!this.ctx) return;
		if (this.ctx.state === 'suspended') void this.ctx.resume();
		return this.ctx;
	}

	/**
	 * Safari's audio session. "playback" is heard like a video, on silent or not, and stops
	 * the visitor's own music: right for a sound turned on by hand, the only kind on touch.
	 */
	private session(type: 'auto' | 'playback') {
		const session = (navigator as { audioSession?: { type: string } }).audioSession;
		if (session && byTouch()) session.type = type;
	}

	private open(volume: number) {
		this.session('playback');
		this.ctx = new AudioContext();
		this.out = this.ctx.createGain();
		this.out.gain.value = volume;
		this.out.connect(this.ctx.destination);
	}

	/* a sound held back by a glide is let go, not played late */
	private wake(then: () => void) {
		if (this.waking) return;
		this.waking = true;
		requestAnimationFrame(() =>
			this.quiet((late) => {
				if (!this.ctx) this.open(0.09);
				this.waking = false;
				if (!late) then();
			})
		);
	}

	private tone(
		at: number,
		freq: number,
		dur: number,
		{ type = 'square' as OscillatorType, to = freq, vol = 1 } = {}
	) {
		const ctx = this.ctx!;
		const o = ctx.createOscillator();
		const g = ctx.createGain();
		o.type = type;
		o.frequency.setValueAtTime(freq, at);
		if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, at + dur);
		g.gain.setValueAtTime(vol, at);
		g.gain.exponentialRampToValueAtTime(0.001, at + dur);
		o.connect(g).connect(this.out!);
		o.start(at);
		o.stop(at + dur + 0.02);
	}

	private noise(at: number, dur: number, { vol = 1, freq = 1200 } = {}) {
		const ctx = this.ctx!;
		const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
		const data = buf.getChannelData(0);
		// stepped noise: hold each value a few samples, like a chip's noise channel
		let v = 0;
		for (let i = 0; i < data.length; i++) {
			if (i % 6 === 0) v = Math.random() * 2 - 1;
			data[i] = v;
		}
		const src = ctx.createBufferSource();
		src.buffer = buf;
		const filter = ctx.createBiquadFilter();
		filter.type = 'bandpass';
		filter.frequency.value = freq;
		const g = ctx.createGain();
		g.gain.setValueAtTime(vol, at);
		g.gain.exponentialRampToValueAtTime(0.001, at + dur);
		src.connect(filter).connect(g).connect(this.out!);
		src.start(at);
	}

	play(name: Sound, n = 0) {
		if (!this.on) return;
		if ((this.ctx?.state as string) === 'interrupted') this.drop();
		if (
			!this.ctx &&
			typeof window !== 'undefined' &&
			'AudioContext' in window &&
			!(navigator.userActivation && !navigator.userActivation.hasBeenActive)
		) {
			// a phone may only allow sound opened inside the tap itself, not a frame later,
			// and its small speaker needs more than a desktop's quiet (Carlos, 27 Dec 2026)
			if (byTouch()) this.open(0.27);
			else {
				this.wake(() => this.play(name, n));
				return;
			}
		}
		const ctx = this.audio();
		if (!ctx) return;
		const t = ctx.currentTime + 0.005;
		switch (name) {
			case 'tap':
				this.tone(t, 1320, 0.03, { to: 880, vol: 0.5 });
				break;
			case 'step':
				this.tone(t, 660, 0.04, { type: 'triangle', vol: 0.9 });
				break;
			case 'palette': {
				const f = PALETTE_NOTES[n % PALETTE_NOTES.length];
				this.tone(t, f, 0.09, { vol: 0.7 });
				this.tone(t, f / 2, 0.12, { type: 'triangle', vol: 0.8 });
				break;
			}
			case 'stamp':
				// a rubber stamp: thud and a little paper
				this.tone(t, 190, 0.09, { to: 70, vol: 1 });
				this.noise(t, 0.05, { vol: 0.5, freq: 900 });
				break;
			case 'open':
				[523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
					this.tone(t + i * 0.045, f, 0.06, { vol: 0.55 })
				);
				break;
			case 'close':
				[1046.5, 783.99, 659.25, 523.25].forEach((f, i) =>
					this.tone(t + i * 0.045, f, 0.06, { vol: 0.55 })
				);
				break;
			case 'on':
				this.tone(t, 783.99, 0.05, { vol: 0.55 });
				this.tone(t + 0.06, 1046.5, 0.07, { vol: 0.55 });
				break;
			case 'off':
				this.tone(t, 1046.5, 0.05, { vol: 0.55 });
				this.tone(t + 0.06, 783.99, 0.07, { vol: 0.55 });
				break;
			case 'slap':
				// ¡pa!
				this.noise(t, 0.09, { vol: 1.6, freq: 1600 });
				this.tone(t, 240, 0.14, { to: 50, vol: 1.2 });
				break;
			case 'peel':
				this.tone(t, 300, 0.12, { to: 1500, vol: 0.5 });
				break;
			case 'blip':
				// the companion talking: one short note, in the palette's own pitch
				this.tone(t, PALETTE_NOTES[n % PALETTE_NOTES.length], 0.025, { vol: 0.3 });
				break;
			case 'acid': {
				// a fast climb through two octaves, wobbling
				const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
				scale.forEach((s, i) => {
					const f = 261.63 * 2 ** (s / 12);
					this.tone(t + i * 0.05, f, 0.08, { vol: 0.5 });
					this.tone(t + i * 0.05, f * 1.01, 0.08, { type: 'sawtooth', vol: 0.25 });
				});
				break;
			}
		}
	}
}

export const sfx = new Sfx();
