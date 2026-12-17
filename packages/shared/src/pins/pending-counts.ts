import { z } from "zod";

export const locationPendingCountSchema = z.object({
	locationId: z.uuid().meta({
		description: "A unit, floor or common area with at least one pending pin.",
	}),
	pendingPins: z.int().min(1).meta({
		description:
			"Pending pins at this location, on its current plans and previous revisions.",
	}),
});

export const locationPendingCountsSchema = z.object({
	items: z.array(locationPendingCountSchema).meta({
		description:
			"Locations with pending pins, ordered by location id. A location absent from this list has none.",
	}),
});

export const disciplinePendingCountSchema = z.object({
	disciplineId: z.uuid().meta({
		description:
			"The discipline recorded on the pins. Never General: a pin on the General plan keeps the discipline chosen for it.",
	}),
	pendingPins: z.int().min(1).meta({
		description:
			"Pending pins of this discipline at the location, on its own plan, the General plan and previous revisions.",
	}),
});

export const disciplinePendingCountsSchema = z.object({
	items: z.array(disciplinePendingCountSchema).meta({
		description:
			"Disciplines with pending pins at the location, ordered by discipline id. A discipline absent from this list has none.",
	}),
});

export type LocationPendingCount = z.infer<typeof locationPendingCountSchema>;
export type LocationPendingCounts = z.infer<typeof locationPendingCountsSchema>;
export type DisciplinePendingCount = z.infer<
	typeof disciplinePendingCountSchema
>;
export type DisciplinePendingCounts = z.infer<
	typeof disciplinePendingCountsSchema
>;
