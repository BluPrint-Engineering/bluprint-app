import type { ApiHandler } from "@/test/renderApp";
import { json } from "@/test/renderApp";

type Counts = Record<string, number>;

function items<K extends string>(key: K, counts: Counts) {
	return Object.entries(counts)
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([id, pendingPins]) => ({ [key]: id, pendingPins }));
}

export function pendingPinsApi(
	projectId: string,
	{
		byLocation = {},
		byDiscipline = {},
	}: { byLocation?: Counts; byDiscipline?: Record<string, Counts> },
): ApiHandler {
	const base = `/api/projects/${projectId}`;
	const atLocation = new RegExp(`^${base}/locations/([^/]+)/pending-pins$`);
	return (url) => {
		if (url.pathname === `${base}/pending-pins`)
			return json({ items: items("locationId", byLocation) });
		const match = atLocation.exec(url.pathname);
		if (!match) return undefined;
		return json({
			items: items("disciplineId", byDiscipline[match[1] ?? ""] ?? {}),
		});
	};
}
