import type { EffectiveRole, Person } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { firstName } from "@/utils/firstName";
import {
	peopleQueryOptions,
	personQueryOptions,
	updatePerson,
} from "../../api";
import { ROLE_LABELS } from "../../peopleText";
import { usePersonFailure } from "../usePersonFailure";

export function useDefaultRole(userId: string) {
	const queryClient = useQueryClient();
	const fail = usePersonFailure(userId);
	const { queryKey } = personQueryOptions(userId);

	return useMutation({
		mutationFn: (role: EffectiveRole) => updatePerson(userId, role),
		onMutate: async (role) => {
			await queryClient.cancelQueries({ queryKey });
			const previous = queryClient.getQueryData<Person>(queryKey);
			queryClient.setQueryData<Person>(queryKey, (old) =>
				old ? { ...old, role } : old,
			);
			return { previous };
		},
		onError: (error, _role, context) => {
			if (context?.previous) {
				queryClient.setQueryData(queryKey, context.previous);
			}
			fail(error);
		},
		onSuccess: (saved) => {
			queryClient.setQueryData(queryKey, saved);
			toast.success(
				`Papel padrão de ${firstName(saved.name)}: ${ROLE_LABELS[saved.role]}`,
			);
		},
		onSettled: () =>
			queryClient.invalidateQueries({
				queryKey: peopleQueryOptions.queryKey,
				exact: true,
			}),
	});
}
