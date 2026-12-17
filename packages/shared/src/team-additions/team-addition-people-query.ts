import { z } from "zod";

export const MIN_PEOPLE_SEARCH_LENGTH = 2;
// an e-mail address reaches 254 characters (RFC 5321), and the search also matches one exactly
export const MAX_PEOPLE_SEARCH_LENGTH = 254;

export const teamAdditionPeopleQuerySchema = z.object({
	q: z
		.string()
		.trim()
		.min(MIN_PEOPLE_SEARCH_LENGTH)
		.max(MAX_PEOPLE_SEARCH_LENGTH)
		.meta({
			description: `What the person typed, at least ${MIN_PEOPLE_SEARCH_LENGTH} characters once trimmed. Finds the people of the caller's organization whose name contains it, wherever in the name it falls, with accents and case ignored (\`fabio\` finds \`Fábio Lima\`), and the one whose e-mail is exactly it, case ignored.`,
			example: "fabio",
		}),
});

export type TeamAdditionPeopleQuery = z.infer<
	typeof teamAdditionPeopleQuerySchema
>;
