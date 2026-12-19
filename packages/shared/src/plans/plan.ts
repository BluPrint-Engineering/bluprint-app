import { z } from "zod";
import { projectParamsSchema } from "../projects/project-params.js";

export const PLAN_NAME_MAX_LENGTH = 120;

export const MAX_PLAN_LOCATIONS = 5000;

export const planNameSchema = z
	.string()
	.trim()
	.min(1)
	.max(PLAN_NAME_MAX_LENGTH)
	.refine(
		(name) => !name.includes("\u0000"),
		"Name must not contain a null character.",
	)
	.meta({
		description: `The plan's name, trimmed, 1 to ${PLAN_NAME_MAX_LENGTH} characters. Plans may share a name.`,
		example: "Planta baixa - pavimento tipo",
	});

export const planSchema = z.object({
	id: z.uuid().meta({ description: "The plan's id." }),
	locationId: z.uuid().meta({
		description: "The unit, floor or common area the plan belongs to.",
	}),
	disciplineId: z.uuid().meta({
		description:
			"The plan's discipline: General, or a discipline with a plan of its own.",
	}),
	fileId: z.uuid().meta({
		description:
			"The plan's image, a confirmed `plan` file of the project; `GET /api/files/{fileId}` opens it. Plans saved together at several locations share it.",
	}),
	width: z.int().positive().meta({
		description:
			"The image's width in pixels, as a browser shows it; a pin's horizontal position is a fraction of it.",
	}),
	height: z.int().positive().meta({
		description:
			"The image's height in pixels, as a browser shows it; a pin's vertical position is a fraction of it.",
	}),
	name: planNameSchema,
	uploadedBy: z.string().nullable().meta({
		description:
			"The id of the person who saved the plan; `null` when that person no longer exists.",
	}),
	uploadedAt: z.iso
		.datetime()
		.meta({ description: "When the plan was saved." }),
	supersededAt: z.iso.datetime().nullable().meta({
		description:
			"When a newer plan of the same discipline replaced it at its location and it became a previous revision, kept with its pins; `null` while it is the current plan.",
	}),
	pendingPins: z.int().min(0).meta({
		description:
			"Pending pins on this plan. A pin on another plan of the same discipline, including General or a previous revision, is not included.",
	}),
});

export const listedPlanSchema = planSchema.extend({
	imageUrl: z.url().meta({
		description:
			"A signed link that opens the plan's image straight from storage: the one `GET /api/files/{fileId}` redirects to. It keeps one address until the hour turns, so a browser reuses the image it already downloaded, and it opens the image until 5 minutes past that turn; reading the plans again gives a fresh one.",
	}),
});

export const planListSchema = z.object({
	items: z.array(listedPlanSchema).meta({
		description:
			"The location's plans, current ones and previous revisions, grouped by discipline in the order the disciplines are listed; in each discipline the current plan comes first, then the previous revisions, newest first.",
	}),
});

export const savedPlansSchema = z.object({
	items: z.array(planSchema).meta({
		description:
			"The current plan at each location of the request, in the request's order: the one saved now, or the one that already used this file.",
	}),
});

export const createPlanSchema = z.object({
	fileId: z.uuid().toLowerCase().meta({
		description:
			"The image: a file of the project, uploaded for the purpose `plan` and confirmed.",
	}),
	name: planNameSchema,
	disciplineId: z.uuid().toLowerCase().meta({
		description:
			"General, or a discipline with a plan of its own that applies at every location of the request.",
	}),
	locationIds: z
		.array(z.uuid().toLowerCase())
		.min(1)
		.max(MAX_PLAN_LOCATIONS)
		.refine((ids) => new Set(ids).size === ids.length, "Ids must not repeat.")
		.meta({
			description: `The units, floors and common areas that get the plan, 1 to ${MAX_PLAN_LOCATIONS}, without repeats. A tower never has a plan.`,
		}),
});

export const renamePlanSchema = z.object({
	name: planNameSchema,
});

export const planParamsSchema = projectParamsSchema.extend({
	planId: z.uuid().meta({ description: "The plan's id." }),
});

export type Plan = z.infer<typeof planSchema>;
export type ListedPlan = z.infer<typeof listedPlanSchema>;
export type PlanList = z.infer<typeof planListSchema>;
export type SavedPlans = z.infer<typeof savedPlansSchema>;
export type CreatePlan = z.infer<typeof createPlanSchema>;
export type RenamePlan = z.infer<typeof renamePlanSchema>;
