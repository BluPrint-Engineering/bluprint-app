import { z } from "zod";

export const personParamsSchema = z.object({
	userId: z.string().min(1).meta({ description: "The person's account id." }),
});

export type PersonParams = z.infer<typeof personParamsSchema>;
