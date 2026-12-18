import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { DeletePasswordField } from "./DeletePasswordField";
import { OnlyAdminDialog } from "./OnlyAdminDialog";
import { useDeleteAccount } from "./useDeleteAccount";
import { useSoleAdmin } from "./useSoleAdmin";

export function DeleteAccount() {
	const [dialog, setDialog] = useState<"delete" | "admin" | null>(null);
	const [password, setPassword] = useState("");
	const row = useRef<HTMLButtonElement>(null);
	const { organization, soleAdmin } = useSoleAdmin();
	const mutation = useDeleteAccount(() => {
		setPassword("");
		setDialog("admin");
	});
	function close() {
		if (mutation.isPending) return;
		setDialog(null);
		setPassword("");
		mutation.reset();
	}
	function returnFocus(event: Event) {
		event.preventDefault();
		row.current?.focus();
	}
	return (
		<>
			<Button
				ref={row}
				type="button"
				variant="ghost"
				className="mt-(--space-6) justify-start text-destructive"
				onClick={() => setDialog(soleAdmin ? "admin" : "delete")}
			>
				<Trash2 aria-hidden="true" /> Excluir minha conta
			</Button>
			{dialog === "delete" && (
				<ConfirmSheet
					title="Excluir sua conta?"
					description={
						<p className="text-pretty">
							{organization?.name &&
								`Você sai da ${organization.name} e de todas as obras. `}
							Nos pins e comentários, seu nome vira Ex-integrante.
						</p>
					}
					body={
						<DeletePasswordField
							password={password}
							wrongPassword={mutation.wrongPassword}
							error={mutation.message}
							setPassword={(value) => {
								setPassword(value);
								mutation.reset();
							}}
						/>
					}
					action={(size, className) => (
						<Button
							type="button"
							variant="destructive"
							size={size}
							className={className}
							disabled={!password || mutation.isPending}
							onClick={() => mutation.mutate({ password })}
						>
							{mutation.isPending && <Spinner aria-hidden="true" />}
							Excluir conta
						</Button>
					)}
					pending={mutation.isPending}
					onOpenChange={(open) => {
						if (!open) close();
					}}
					onCloseAutoFocus={returnFocus}
				/>
			)}
			{dialog === "admin" && (
				<OnlyAdminDialog
					company={organization?.name}
					onClose={close}
					onCloseAutoFocus={returnFocus}
				/>
			)}
		</>
	);
}
