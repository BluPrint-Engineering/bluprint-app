import { z } from "zod";
import { projectStatusFilterSchema } from "./project-status.js";

export const PROJECT_PAGE_SIZE = 12;
export const MAX_PROJECT_PAGE_SIZE = 100;

export const projectSorts = ["myUse", "recent", "name", "activity"] as const;

export const projectSortSchema = z.enum(projectSorts);

export const MAX_PROJECT_SEARCH_LENGTH = 100;

export const projectListQuerySchema = z.object({
	page: z.coerce.number().int().min(1).default(1).meta({
		description:
			"1-based page number. A page past the last one answers an empty `items` with the real `total`.",
		example: 2,
	}),
	pageSize: z.coerce
		.number()
		.int()
		.min(1)
		.max(MAX_PROJECT_PAGE_SIZE)
		.default(PROJECT_PAGE_SIZE)
		.meta({ description: "Projects per page.", example: PROJECT_PAGE_SIZE }),
	q: z.string().trim().max(MAX_PROJECT_SEARCH_LENGTH).default("").meta({
		description:
			"Keeps the projects whose name contains this text, wherever in the name it falls. Accents and case never matter: `edificio` finds `Edifício Aurora`. Blank means no search.",
		example: "edificio",
	}),
	status: projectStatusFilterSchema.default("active").meta({
		description:
			"`active`: projects in progress. `delivered`: handed over. `all`: both. `total` and `items` follow it; `counts` does not.",
		example: "delivered",
	}),
	sort: projectSortSchema.default("myUse").meta({
		description:
			"`myUse`: the caller's new projects first (`isNew`), the most recently added first; then the caller's recent use; projects they never used come after, by the project's last activity. `recent`: newest first. `name`: alphabetical in pt-BR, where accents and case never move a name out of its letter. `activity`: most recent last activity first. Ties break by id, so pages never overlap.",
		example: "myUse",
	}),
	manager: z.string().min(1).optional().meta({
		description:
			"A user id: keeps the projects where that user is `manager`. Applied for the organization's `admin`, ignored for everyone else.",
	}),
});

export type ProjectSort = z.infer<typeof projectSortSchema>;
export type ProjectListQuery = z.infer<typeof projectListQuerySchema>;
