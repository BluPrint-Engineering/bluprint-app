import { z } from "zod";

export const invitationEmailSchema = z
	.string()
	.trim()
	.toLowerCase()
	.check(z.email())
	.meta({
		description:
			"The address the invitation goes to. Surrounding spaces are dropped and the address is lowercased before it is checked and stored, so `Maria@Obra.com ` and `maria@obra.com` are the same person.",
		example: "maria.souza@construtorahorizonte.com.br",
	});
