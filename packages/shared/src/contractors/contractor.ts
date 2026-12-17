import { z } from "zod";

export const CONTRACTOR_NAME_MAX_LENGTH = 60;

export const contractorNameSchema = z
	.string()
	.trim()
	.min(1)
	.max(CONTRACTOR_NAME_MAX_LENGTH)
	.meta({
		description: `The contractor's name, trimmed, 1 to ${CONTRACTOR_NAME_MAX_LENGTH} characters. Unique in the project, ignoring accents, case and repeated spaces.`,
		example: "Hellers Instalações",
	});

export const contractorSchema = z.object({
	id: z.uuid().meta({ description: "The contractor's id." }),
	name: contractorNameSchema,
	active: z.boolean().meta({
		description:
			"False once the contractor was deactivated. A deactivated contractor leaves the choice for new pins; the pins it already has stay with it.",
	}),
	deactivatedAt: z.iso.datetime().nullable().meta({
		description: "When the contractor was deactivated; `null` while active.",
	}),
	deactivatedBy: z.string().nullable().meta({
		description:
			"The id of the person who deactivated the contractor; `null` while active, or when that person no longer exists.",
	}),
	disciplineIds: z.array(z.uuid()).meta({
		description:
			"The disciplines the contractor serves, in the order the disciplines are listed. Never includes General.",
	}),
	pendingPins: z.number().int().min(0).meta({
		description:
			"Pending pins assigned to this contractor in the project. A completed pin is not included.",
	}),
});

export const contractorListSchema = z.object({
	items: z.array(contractorSchema).meta({
		description:
			"The project's contractors, active ones first, each group by name.",
	}),
});

export const createContractorSchema = z.object({
	name: contractorNameSchema,
});

export const updateContractorSchema = z
	.object({
		name: contractorNameSchema.optional(),
		disciplineIds: z.array(z.uuid()).max(50).optional().meta({
			description:
				"The whole set of disciplines the contractor serves; it replaces the current one. Repeated ids count once. General is refused.",
		}),
	})
	.refine(
		({ name, disciplineIds }) =>
			name !== undefined || disciplineIds !== undefined,
		{ message: "Send a name, disciplines or both." },
	);

export const contractorParamsSchema = z.object({
	id: z.uuid().meta({ description: "The project's id." }),
	contractorId: z.uuid().meta({ description: "The contractor's id." }),
});

export type Contractor = z.infer<typeof contractorSchema>;
export type ContractorList = z.infer<typeof contractorListSchema>;
export type CreateContractor = z.infer<typeof createContractorSchema>;
export type UpdateContractor = z.infer<typeof updateContractorSchema>;
