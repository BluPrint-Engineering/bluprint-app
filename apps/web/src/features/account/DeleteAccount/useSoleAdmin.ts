import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionQueryOptions } from "@/features/auth";
import { peopleQueryOptions } from "@/features/people/api";
import { organizationQueryOptions } from "../api";

export function useSoleAdmin() {
	const client = useQueryClient();
	const { data: organization } = useQuery(organizationQueryOptions);
	const { data: session } = useQuery(sessionQueryOptions);
	const people = useQuery({
		...peopleQueryOptions,
		enabled: organization?.role === "admin",
	});
	async function isSoleAdmin() {
		const org =
			organization ??
			(await client.fetchQuery(organizationQueryOptions).catch(() => null));
		const list =
			org?.role === "admin"
				? (people.data ??
					(await client.fetchQuery(peopleQueryOptions).catch(() => null)))
				: null;
		return Boolean(
			org?.role === "admin" &&
				list &&
				session?.user.id &&
				!list.people.some(
					(person) =>
						person.role === "admin" && person.userId !== session.user.id,
				),
		);
	}
	return { organization, isSoleAdmin };
}
