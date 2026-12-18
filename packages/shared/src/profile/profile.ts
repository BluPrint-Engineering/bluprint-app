import { z } from "zod";

export const profileSchema = z.object({
	name: z.string().meta({
		description: "The person's full name, as saved.",
		example: "Maria Souza",
	}),
	image: z.string().nullable().meta({
		description:
			"The value of the account's `image` field, `null` while the person has no photo.",
	}),
});

export type Profile = z.infer<typeof profileSchema>;
