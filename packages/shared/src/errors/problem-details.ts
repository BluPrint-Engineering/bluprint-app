import { z } from "zod";

export const fieldErrorSchema = z.object({
	pointer: z.string().meta({
		description:
			"JSON Pointer to the offending input, rooted at where it was sent: `/body`, `/query` or `/param`.",
		example: "/query/verbose",
	}),
	code: z.string().meta({ example: "INVALID_FORMAT" }),
	detail: z.string().meta({ example: "Invalid input" }),
});

export const problemDetailsSchema = z.object({
	type: z.string().meta({ example: "about:blank" }),
	title: z.string().meta({
		description: "The HTTP reason phrase for `status`.",
		example: "Not Found",
	}),
	status: z.number().int().meta({ example: 404 }),
	code: z.string().meta({
		description:
			"Stable and machine-readable. Clients branch and translate on this, never on `title` or `detail`.",
		example: "NOT_FOUND",
	}),
	detail: z.string().optional().meta({
		description: "What went wrong in this occurrence, in English.",
	}),
	instance: z.string().optional().meta({
		description: "The request path, without its query string.",
		example: "/api/projects",
	}),
	errors: z.array(fieldErrorSchema).optional().meta({
		description: "One entry per invalid input, present on `VALIDATION_FAILED`.",
	}),
	requested: z.int().optional().meta({
		description:
			"Units the request asked for from the free units, present on `NO_UNITS_LEFT`.",
		example: 80,
	}),
	available: z.int().optional().meta({
		description:
			"Units that were free when the request was refused, present on `NO_UNITS_LEFT`.",
		example: 30,
	}),
	used: z.int().optional().meta({
		description:
			"Units the project uses, present on `RESERVATION_BELOW_USED`: the least its reservation can be.",
		example: 250,
	}),
	projectId: z.uuid().optional().meta({
		description:
			"The project a request to `PATCH /organization/units/reservations` was refused for, present on `PROJECT_NOT_FOUND` and `PROJECT_DELIVERED`.",
	}),
	items: z
		.array(
			z.object({
				projectId: z.uuid(),
				used: z.int().meta({ example: 250 }),
			}),
		)
		.optional()
		.meta({
			description:
				"One entry per refused project, present on `RESERVATION_BELOW_USED` from `PATCH /organization/units/reservations`: `used` is the least that project's reservation can be.",
		}),
	names: z
		.array(z.string())
		.optional()
		.meta({
			description:
				"The names that clashed, as the request sent them, present on `LOCATION_NAME_TAKEN` and `TYPOLOGY_NAME_TAKEN`.",
			example: ["Torre A", "901"],
		}),
	ids: z.array(z.uuid()).optional().meta({
		description:
			"The ids of the locations a request was refused for: those that do not exist in the project, on `LOCATION_NOT_FOUND` from `POST .../discipline-batches`; those that cannot hold a plan, on `PLAN_LOCATION_INVALID`; those where the discipline is turned off, on `DISCIPLINE_NOT_APPLIED`.",
	}),
	name: z.string().optional().meta({
		description:
			"The name as it is already spelled in the project, present on `DISCIPLINE_NAME_TAKEN`.",
		example: "Pintura",
	}),
	retryAfterSeconds: z.int().positive().optional().meta({
		description:
			"Seconds until the invitation can be sent again, present on `INVITATION_RESEND_TOO_SOON`.",
		example: 42,
	}),
	disciplineId: z.uuid().optional().meta({
		description:
			"The id the request gave the discipline whose name is in use, present on `DISCIPLINE_NAME_TAKEN` from `POST .../structure`. A client that compares names differently from the project still finds the refused discipline by it.",
	}),
});

export type FieldError = z.infer<typeof fieldErrorSchema>;
export type ProblemDetails = z.infer<typeof problemDetailsSchema>;
