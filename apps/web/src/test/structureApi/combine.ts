import type { ApiHandler } from "@/test/renderApp";

export function combine(...handlers: ApiHandler[]): ApiHandler {
	return (url, init) => {
		for (const handler of handlers) {
			const answered = handler(url, init);
			if (answered) return answered;
		}
		return undefined;
	};
}
