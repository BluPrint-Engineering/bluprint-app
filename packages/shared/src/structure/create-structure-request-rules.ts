import type { z } from "zod";

type Ctx = z.core.$RefinementCtx;

export const refuse = (
	ctx: Ctx,
	path: (string | number)[],
	message: string,
) => {
	ctx.addIssue({ code: "custom", path, message });
};

export const refuseRepeatedDisciplineId = (
	ctx: Ctx,
	id: string,
	index: number,
	seen: Set<string>,
) => {
	if (seen.has(id)) {
		refuse(
			ctx,
			["disciplines", index, "id"],
			"Two disciplines in the request share an id.",
		);
	}
	seen.add(id);
};

export const refuseRepeatedTypologyId = (
	ctx: Ctx,
	id: string,
	typeIndex: number,
	seen: Set<string>,
) => {
	if (seen.has(id)) {
		refuse(
			ctx,
			["typologies", typeIndex, "id"],
			"Two typologies in the request share an id.",
		);
	}
	seen.add(id);
};

export const refuseRepeatedTypologyRoomId = (
	ctx: Ctx,
	id: string,
	typeIndex: number,
	roomIndex: number,
	seen: Set<string>,
) => {
	if (seen.has(id)) {
		refuse(
			ctx,
			["typologies", typeIndex, "rooms", roomIndex, "id"],
			"Two rooms in the request share an id.",
		);
	}
	seen.add(id);
};

export const refuseRepeatedTypologyRoomName = (
	ctx: Ctx,
	comparableName: string,
	typeIndex: number,
	roomIndex: number,
	seen: Set<string>,
) => {
	if (seen.has(comparableName)) {
		refuse(
			ctx,
			["typologies", typeIndex, "rooms", roomIndex, "name"],
			"A typology lists the same room name twice.",
		);
	}
	seen.add(comparableName);
};

export const refuseRepeatedLocationId = (
	ctx: Ctx,
	id: string,
	index: number,
	seen: Set<string>,
) => {
	if (seen.has(id)) {
		refuse(
			ctx,
			["locations", index, "id"],
			"Two locations in the request share an id.",
		);
	}
	seen.add(id);
};
