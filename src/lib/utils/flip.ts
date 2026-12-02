export interface DirectFlipOptions {
	fromRect: DOMRect;
	toRect: DOMRect;
	targetEl: HTMLElement;
	durationMs?: number;
}

/**
 * Animates the actual target element smoothly from its previous center coordinates
 * (in the Waiting Queue) to its final position (in Currently Serving) using WAAPI.
 * Zero ghost elements, zero opacity flicker, zero leftovers.
 */
export function animateDirectFlip({
	fromRect,
	toRect,
	targetEl,
	durationMs = 360
}: DirectFlipOptions): void {
	if (typeof targetEl.animate !== 'function') return;

	const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
	const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);

	if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

	targetEl.style.position = 'relative';
	targetEl.style.zIndex = '30';
	targetEl.style.willChange = 'transform';

	const anim = targetEl.animate(
		[
			{ transform: `translate3d(${dx}px, ${dy}px, 0)` },
			{ transform: 'translate3d(0, 0, 0)' }
		],
		{
			duration: durationMs,
			easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
		}
	);

	const cleanup = () => {
		targetEl.style.position = '';
		targetEl.style.zIndex = '';
		targetEl.style.willChange = '';
	};

	anim.finished.then(cleanup, cleanup);
}
