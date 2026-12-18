import { useRouter } from "@tanstack/react-router";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";

export function OnlyAdminDialog({
	company,
	onClose,
	onCloseAutoFocus,
}: {
	company: string | undefined;
	onClose: () => void;
	onCloseAutoFocus: (event: Event) => void;
}) {
	const router = useRouter();
	return (
		<ConfirmSheet
			title="Você é o único admin"
			description={
				<p className="text-pretty">
					<TextLines>
						{`A ${company ?? "construtora"} precisa de um admin.\nTorne outra pessoa admin em Pessoas antes de excluir a sua conta.`}
					</TextLines>
				</p>
			}
			action={(size, className) => (
				<Button
					type="button"
					size={size}
					className={className}
					onClick={() => {
						onClose();
						void router.navigate({ to: "/people" });
					}}
				>
					Ir para Pessoas
				</Button>
			)}
			pending={false}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			onCloseAutoFocus={onCloseAutoFocus}
		/>
	);
}
