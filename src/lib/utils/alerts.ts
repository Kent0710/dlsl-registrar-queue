let audioContext: AudioContext | null = null;

function ensureAudioContext(): AudioContext | null {
	if (typeof window === 'undefined') return null;
	const AudioCtx =
		window.AudioContext ||
		(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!AudioCtx) return null;

	if (!audioContext) {
		audioContext = new AudioCtx();
	}
	if (audioContext.state === 'suspended') {
		void audioContext.resume();
	}
	return audioContext;
}

export function unlockAudioAlert(): boolean {
	const ctx = ensureAudioContext();
	return ctx !== null;
}

export function triggerHapticAlert(): void {
	if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
		navigator.vibrate([220, 100, 220, 100, 420]);
	}
}

export function playCallChime(): void {
	const ctx = ensureAudioContext();
	if (!ctx) return;

	try {
		const now = ctx.currentTime;
		const notes = [587.33, 880.0]; // D5 -> A5 calm two-tone chime

		notes.forEach((frequency, index) => {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			const start = now + index * 0.18;

			osc.type = 'sine';
			osc.frequency.setValueAtTime(frequency, start);

			gain.gain.setValueAtTime(0.0001, start);
			gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
			gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);

			osc.connect(gain);
			gain.connect(ctx.destination);

			osc.start(start);
			osc.stop(start + 0.48);
		});
	} catch {
		// Ignore autoplay restrictions when audio has not been unlocked yet
	}
}

export function triggerStudentCallAlert(soundEnabled: boolean): void {
	triggerHapticAlert();
	if (soundEnabled) {
		playCallChime();
	}
}
