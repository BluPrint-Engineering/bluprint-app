import { INVALID_PASSWORD, ONLY_ADMIN } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { discardSession } from "@/features/auth";
import { ApiError } from "@/lib/api";
import { deleteAccount } from "../api";
import { AccountDialog } from "./AccountDialog";
import { DeletePasswordField } from "./DeletePasswordField";
import { OnlyAdminDialog } from "./OnlyAdminDialog";
import { useSoleAdmin } from "./useSoleAdmin";

export function DeleteAccount() {
	const [dialog, setDialog] = useState<"delete" | "admin" | null>(null);
	const [password, setPassword] = useState("");
	const router = useRouter();
	const client = useQueryClient();
	const { organization, isSoleAdmin } = useSoleAdmin();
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
			) {
				setPassword("");
				setDialog("admin");
			}
		},
	});
	const wrongPassword =
		mutation.error instanceof ApiError &&
		mutation.error.status === 400 &&
		mutation.error.problem?.code === INVALID_PASSWORD;
	const message =
		mutation.error instanceof ApiError && mutation.error.status === 429
			? "Muitas tentativas seguidas. Espere 1 minuto e tente de novo."
			: "Não foi possível excluir a conta. Tente de novo.";
	function close() {
		if (mutation.isPending) return;
		setDialog(null);
		setPassword("");
		mutation.reset();
	}
	async function open() {
		setDialog((await isSoleAdmin()) ? "admin" : "delete");
	}
	return (
		<>
			<Button
				type="button"
				variant="ghost"
				className="mt-(--space-6) justify-start text-destructive"
				onClick={() => void open()}
			>
				<Trash2 aria-hidden="true" /> Excluir minha conta
			</Button>
			<AccountDialog
				open={dialog === "delete"}
				onClose={close}
				title="Excluir sua conta?"
				description={`${organization?.name ? `Você sai da ${organization.name} e de todas as obras. ` : ""}Nos pins e comentários, seu nome vira Ex-integrante.`}
				action={
					<Button
						variant="destructive"
						disabled={!password || mutation.isPending}
						onClick={() => mutation.mutate(password)}
					>
						Excluir conta
					</Button>
				}
			>
				<DeletePasswordField
					password={password}
					wrongPassword={wrongPassword}
					error={mutation.isError && !wrongPassword ? message : null}
					setPassword={(value) => {
						setPassword(value);
						mutation.reset();
					}}
				/>
			</AccountDialog>
			<OnlyAdminDialog
				open={dialog === "admin"}
				onClose={close}
				company={organization?.name}
			/>
		</>
	);
}
