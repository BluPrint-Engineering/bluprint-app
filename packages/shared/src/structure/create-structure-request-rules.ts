import type { z } from "zod";
import type { NewLocation, NewTypology } from "./create-structure.js";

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
	disciplines: { id: string }[],
) => {
	const seen = new Set<string>();
	disciplines.forEach(({ id }, index) => {
		if (seen.has(id)) {
			refuse(
				ctx,
				["disciplines", index, "id"],
				"Two disciplines in the request share an id.",
			);
		}
		seen.add(id);
	});
};

export const refuseRepeatedTypologyId = (
	ctx: Ctx,
	typologies: NewTypology[],
) => {
	const seen = new Set<string>();
	typologies.forEach(({ id }, index) => {
		if (seen.has(id)) {
			refuse(
				ctx,
				["typologies", index, "id"],
				"Two typologies in the request share an id.",
			);
		}
		seen.add(id);
	});
};

export const refuseRepeatedTypologyRoomId = (
	ctx: Ctx,
	typologies: NewTypology[],
) => {
	const seen = new Set<string>();
	typologies.forEach((typology, typeIndex) => {
		typology.rooms.forEach((room, roomIndex) => {
			if (seen.has(room.id)) {
				refuse(
					ctx,
					["typologies", typeIndex, "rooms", roomIndex, "id"],
					"Two rooms in the request share an id.",
				);
			}
			seen.add(room.id);
		});
	});
};

export const refuseRepeatedTypologyRoomName = (
	ctx: Ctx,
	typologies: NewTypology[],
	comparable: (name: string) => string,
) => {
	typologies.forEach((typology, typeIndex) => {
		const seen = new Set<string>();
		typology.rooms.forEach((room, roomIndex) => {
			const name = comparable(room.name);
			if (seen.has(name)) {
				refuse(
					ctx,
					["typologies", typeIndex, "rooms", roomIndex, "name"],
					"A typology lists the same room name twice.",
				);
			}
			seen.add(name);
		});
	});
};

export const refuseRepeatedLocationId = (
	ctx: Ctx,
	locations: NewLocation[],
) => {
	const seen = new Set<string>();
	locations.forEach(({ id }, index) => {
		if (seen.has(id)) {
			refuse(
				ctx,
				["locations", index, "id"],
				"Two locations in the request share an id.",
			);
		}
		seen.add(id);
	});
};
