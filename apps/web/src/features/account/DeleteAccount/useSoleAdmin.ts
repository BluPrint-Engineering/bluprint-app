import { useQuery } from "@tanstack/react-query";
import { sessionQueryOptions } from "@/features/auth";
import { peopleQueryOptions } from "@/features/people/api";
import { organizationQueryOptions } from "../api";

export function useSoleAdmin() {
	const { data: organization } = useQuery(organizationQueryOptions);
	const { data: session } = useQuery(sessionQueryOptions);
	const { data: list } = useQuery({
		...peopleQueryOptions,
		enabled: organization?.role === "admin",
	});
	const userId = session?.user.id;
	const soleAdmin = Boolean(
		organization?.role === "admin" &&
			list &&
			userId &&
			!list.people.some(
				(person) => person.role === "admin" && person.userId !== userId,
			),
	);
	return { organization, soleAdmin };
}
