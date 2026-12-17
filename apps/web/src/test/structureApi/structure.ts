import {
	LOCATION_NOT_FOUND,
	type LocationDetail,
	type Structure,
} from "@bluprint/shared";
import { pendingPinsApi } from "@/test/pendingPinsApi";
import { type ApiHandler, json } from "@/test/renderApp";
import { locationIn } from "./builders";
import { baseCatalog } from "./disciplines";

export function structureApi(
	projectId: string,
	structure: Structure,
	details: Record<string, Partial<LocationDetail>> = {},
): ApiHandler {
	const nothingPending = pendingPinsApi(projectId, {});
	return (url, init) => {
		const base = `/api/projects/${projectId}`;
		if (url.pathname === `${base}/structure`) return json(structure);
		if (url.pathname === `${base}/disciplines`) {
			return json({ items: baseCatalog() });
		}
		if (url.pathname === `${base}/room-names`) return json({ names: [] });
		const pending = nothingPending(url, init);
		if (pending) return pending;
		const match = new RegExp(`^${base}/locations/([^/]+)$`).exec(url.pathname);
		if (!match) return undefined;
		const found = locationIn(structure, match[1] ?? "", details);
		return found
			? json(found)
			: json(
					{
						type: "about:blank",
						title: "Not Found",
						status: 404,
						code: LOCATION_NOT_FOUND,
					},
					404,
				);
	};
}

export function roomNamesApi(projectId: string, names: string[]): ApiHandler {
	return (url, init) =>
		url.pathname === `/api/projects/${projectId}/room-names` &&
		(init?.method ?? "GET") === "GET"
			? json({ names })
			: undefined;
}
