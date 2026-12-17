import { z } from "zod";

export const invitationParamsSchema = z.object({
	id: z.uuid().meta({ description: "The invitation's id." }),
});

export type InvitationParams = z.infer<typeof invitationParamsSchema>;
