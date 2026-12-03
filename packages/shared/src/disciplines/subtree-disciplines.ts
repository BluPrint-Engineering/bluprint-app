import { z } from "zod";

export const subtreeDisciplinesSchema = z.object({
	disciplines: z
		.array(
			z.object({
				id: z.uuid().meta({ description: "The discipline's id." }),
				locationIds: z.array(z.uuid()).meta({
					description:
						"The units and common areas the read reaches where the discipline applies: the exception stored there when there is one, otherwise the discipline's default (ADR 0081). Empty when it applies at none of them.",
				}),
			}),
		)
		.meta({
			description:
				"Every discipline of the project except General, in the order of the catalog (Hidráulica, Elétrica, then the extra ones in the order they were created), each with where it applies among the units and common areas at or below the location.",
		}),
});

export type SubtreeDisciplines = z.infer<typeof subtreeDisciplinesSchema>;
