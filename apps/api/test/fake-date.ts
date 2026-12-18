const REAL_TIMERS_EXCEPT_DATE = [
	"hrtime",
	"nextTick",
	"performance",
	"queueMicrotask",
	"requestAnimationFrame",
	"cancelAnimationFrame",
	"requestIdleCallback",
	"cancelIdleCallback",
	"setImmediate",
	"clearImmediate",
	"setInterval",
	"clearInterval",
	"setTimeout",
	"clearTimeout",
] as const;

export function freezeDate(at: number): void {
	jest.useFakeTimers({ doNotFake: [...REAL_TIMERS_EXCEPT_DATE], now: at });
}
