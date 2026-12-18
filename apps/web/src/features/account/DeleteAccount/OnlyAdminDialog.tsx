import { useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { AccountDialog } from "./AccountDialog";

export function OnlyAdminDialog({
	open,
	onClose,
	company,
}: {
	open: boolean;
	onClose: () => void;
	company: string | undefined;
}) {
	const router = useRouter();
	return (
		<AccountDialog
			open={open}
			onClose={onClose}
			title="Você é o único admin"
			description={`A ${company ?? "construtora"} precisa de um admin. Torne outra pessoa admin em Pessoas antes de excluir a sua conta.`}
			action={
				<Button
					onClick={() => {
						onClose();
						void router.navigate({ to: "/people" });
					}}
				>
					Ir para Pessoas
				</Button>
			}
		/>
	);
}
