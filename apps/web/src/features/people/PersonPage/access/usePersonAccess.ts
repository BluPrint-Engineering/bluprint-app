import type { Person, PersonList } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
	peopleQueryOptions,
	personQueryOptions,
	removePerson,
	updatePerson,
} from "../../api";
import { usePersonFailure } from "../usePersonFailure";

export function usePersonAccess(person: Person, onDone: () => void) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const fail = usePersonFailure(person.userId);
	const personKey = personQueryOptions(person.userId).queryKey;
	const listKey = peopleQueryOptions.queryKey;
	const failed = (error: unknown) => {
		onDone();
		fail(error);
	};

	const makeAdmin = useMutation({
		mutationFn: () => updatePerson(person.userId, "admin"),
		onSuccess: (saved) => {
			queryClient.setQueryData(personKey, saved);
			onDone();
			toast.success(`${saved.name} agora é admin`);
			return queryClient.invalidateQueries({ queryKey: listKey, exact: true });
		},
		onError: failed,
	});

	const removeFromOrganization = useMutation({
		mutationFn: () => removePerson(person.userId),
		onSuccess: async () => {
			queryClient.setQueryData<PersonList>(listKey, (old) =>
				old
					? {
							people: old.people.filter(
								({ userId }) => userId !== person.userId,
							),
						}
					: old,
			);
			onDone();
			toast.success(`${person.name} saiu da construtora`);
			await navigate({ to: "/people", replace: true });
			queryClient.removeQueries({ queryKey: personKey });
			return queryClient.invalidateQueries({ queryKey: listKey, exact: true });
		},
		onError: failed,
	});

	return { makeAdmin, removeFromOrganization };
}
