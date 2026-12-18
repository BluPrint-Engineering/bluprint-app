import { INVALID_PASSWORD, ONLY_ADMIN } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { discardSession } from "@/features/auth";
import { ApiError } from "@/lib/api";
import { deleteAccount } from "../api";

const TOO_MANY_ATTEMPTS =
	"Muitas tentativas seguidas.\nEspere 1 minuto e tente de novo.";
const DELETE_FAILED = "Não foi possível excluir a conta.\nTente de novo.";

export function useDeleteAccount(onOnlyAdmin: () => void) {
	const router = useRouter();
	const client = useQueryClient();
	const mutation = useMutation({
		networkMode: "always",
		mutationFn: deleteAccount,
		onSuccess: async () => {
			discardSession(client);
			await router.navigate({ to: "/login" });
			client.clear();
		},
		onError: (error) => {
			if (
				error instanceof ApiError &&
				error.status === 409 &&
				error.problem?.code === ONLY_ADMIN
			)
				onOnlyAdmin();
		},
	});
	const { error } = mutation;
	const status = error instanceof ApiError ? error.status : null;
	const wrongPassword =
		error instanceof ApiError &&
		status === 400 &&
		error.problem?.code === INVALID_PASSWORD;
	const message =
		!error || wrongPassword
			? null
			: status === 429
				? TOO_MANY_ATTEMPTS
				: DELETE_FAILED;
	return { ...mutation, wrongPassword, message };
}
