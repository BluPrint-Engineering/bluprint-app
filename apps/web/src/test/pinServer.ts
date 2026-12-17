import type { CreatePin, MovePin, Pin, UpdatePin } from "@bluprint/shared";
import { OBRA } from "@/test/locationPage";
import {
	geral,
	nextPinNumber,
	type PinItem,
	power,
	unit,
	water,
} from "@/test/planPins";
import { type ApiHandler, json, signedIn } from "@/test/renderApp";

export type PinAnswer = "saved" | "offline" | "lost" | Promise<Response>;

const NO_NETWORK = () => Promise.reject(new TypeError("Load failed"));
const SAVED_AT = "2026-12-17T11:20:00Z";

function created(body: CreatePin, projectId: string): Pin {
	return {
		id: body.id,
		projectId,
		planId: body.planId,
		locationId: unit.id,
		number: nextPinNumber(),
		disciplineId:
			body.disciplineId ??
			[geral, water, power].find(({ id }) => id === body.planId)
				?.disciplineId ??
			"",
		roomId: body.roomId ?? null,
		contractorId: body.contractorId ?? null,
		title: body.title,
		description: body.description ?? null,
		x: body.x,
		y: body.y,
		status: "pending",
		createdBy: signedIn.user.id,
		createdAt: SAVED_AT,
		updatedAt: SAVED_AT,
		completedBy: null,
		completedAt: null,
		photos: body.photos.map((photo, position) => ({ ...photo, position })),
	};
}

function edited(pin: Pin, body: UpdatePin): Pin {
	return {
		...pin,
		title: body.title ?? pin.title,
		description:
			body.description === undefined ? pin.description : body.description,
		roomId: body.roomId === undefined ? pin.roomId : body.roomId,
		contractorId:
			body.contractorId === undefined ? pin.contractorId : body.contractorId,
	};
}

const itemOf = (pin: Pin): PinItem => ({
	id: pin.id,
	projectId: pin.projectId,
	planId: pin.planId,
	locationId: pin.locationId,
	number: pin.number,
	disciplineId: pin.disciplineId,
	roomId: pin.roomId,
	contractorId: pin.contractorId,
	title: pin.title,
	x: pin.x,
	y: pin.y,
	status: pin.status,
	photoCount: pin.photos.length,
});

function fileStorage(base: string) {
	const uploads: { id: string; purpose: string }[] = [];
	const confirmed: string[] = [];
	const handler: ApiHandler = (url, init) => {
		if (init?.method === "PUT" && url.hostname === "storage.test") {
			return new Response(null, { status: 200 });
		}
		if (url.pathname === `${base}/files`) {
			const asked = JSON.parse(String(init?.body));
			uploads.push({ id: asked.id, purpose: asked.purpose });
			return json({
				id: asked.id,
				uploadUrl: `https://storage.test/${asked.id}`,
			});
		}
		const id = /\/files\/([^/]+)\/confirm$/.exec(url.pathname)?.[1];
		if (!id) return undefined;
		confirmed.push(id);
		return json({
			id,
			purpose: "pin_photo",
			contentType: "image/jpeg",
			size: 391_204,
			width: 2048,
			height: 1536,
		});
	};
	return { handler, uploads, confirmed };
}

export function pinServer(pins: PinItem[], projectId = OBRA.id) {
	const base = `/api/projects/${projectId}`;
	const files = fileStorage(base);
	const stored = new Map<string, Pin>();
	const sent: CreatePin[] = [];
	const edits: UpdatePin[] = [];
	const moves: MovePin[] = [];
	let offline = false;
	let nextAnswer: PinAnswer = "saved";

	function store(pin: Pin) {
		stored.set(pin.id, pin);
		const at = pins.findIndex(({ id }) => id === pin.id);
		if (at === -1) pins.push(itemOf(pin));
		else pins[at] = itemOf(pin);
		return pin;
	}
	function answer(write: () => Pin, status: number) {
		const next = nextAnswer;
		nextAnswer = "saved";
		if (next instanceof Promise) return next;
		if (next === "offline") return NO_NETWORK();
		const pin = write();
		return next === "lost" ? NO_NETWORK() : json(pin, status);
	}
	function savedPin(pinId: string) {
		const pin = stored.get(pinId);
		if (!pin) throw new Error(`pin ${pinId} was never saved here`);
		return pin;
	}
	function pinWrite(path: string, method: string, body: string) {
		if (path === `${base}/pins` && method === "POST") {
			const pinBody: CreatePin = JSON.parse(body);
			sent.push(pinBody);
			return answer(
				() => stored.get(pinBody.id) ?? store(created(pinBody, projectId)),
				201,
			);
		}
		const [pinId, action] = path.slice(`${base}/pins/`.length).split("/");
		if (!path.startsWith(`${base}/pins/`) || !pinId) return undefined;
		if (action === "move" && method === "POST") {
			const point: MovePin = JSON.parse(body);
			moves.push(point);
			return answer(() => store({ ...savedPin(pinId), ...point }), 200);
		}
		if (action !== undefined || method !== "PATCH") return undefined;
		const fields: UpdatePin = JSON.parse(body);
		edits.push(fields);
		return answer(() => store(edited(savedPin(pinId), fields)), 200);
	}

	const handler: ApiHandler = (url, init) => {
		const method = init?.method ?? "GET";
		if (method === "GET") {
			const pin = stored.get(url.pathname.slice(`${base}/pins/`.length));
			return pin && json(pin);
		}
		if (offline) return NO_NETWORK();
		return (
			files.handler(url, init) ??
			pinWrite(url.pathname, method, String(init?.body))
		);
	};
	return {
		handler,
		sent,
		edits,
		moves,
		uploads: files.uploads,
		confirmed: files.confirmed,
		stored,
		setOffline(next: boolean) {
			offline = next;
		},
		answerNext(next: PinAnswer) {
			nextAnswer = next;
		},
	};
}
