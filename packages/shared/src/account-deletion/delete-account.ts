import { z } from "zod";
import { PASSWORD_MAX_LENGTH } from "../auth/password-policy.js";

export const deleteAccountSchema = z.object({
	password: z.string().min(1).max(PASSWORD_MAX_LENGTH).meta({
		description:
			"The account's current password, asked again so a session left open cannot delete the account.",
	}),
});

export type DeleteAccount = z.infer<typeof deleteAccountSchema>;
