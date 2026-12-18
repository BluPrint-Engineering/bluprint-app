import { LogOut, Trash2, UserRound } from "lucide-react";
import { useRef, useState } from "react";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { DeletePasswordField } from "./DeletePasswordField";
import { OnlyAdminDialog } from "./OnlyAdminDialog";
import { useDeleteAccount } from "./useDeleteAccount";
import { useSoleAdmin } from "./useSoleAdmin";

function Consequences({ company }: { company: string | undefined }) {
	const rows = [
		...(company
			? [{ Icon: LogOut, text: `Você sai da ${company} e de todas as obras.` }]
			: []),
		{
			Icon: UserRound,
			text: "Nos pins e comentários, seu nome vira Ex-integrante.",
		},
	];
	return (
		<ul className="grid gap-(--space-3)">
			{rows.map(({ Icon, text }) => (
				<li
					key={text}
					className="grid grid-cols-[18px_minmax(0,1fr)] items-start gap-(--space-3)"
				>
					<Icon className="mt-px size-4.5 text-muted-foreground" aria-hidden />
					<span className="text-pretty">{text}</span>
				</li>
			))}
		</ul>
	);
}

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
			<button
				ref={row}
				type="button"
				className="flex min-h-14 w-full items-center gap-3 pr-3 pl-4 text-left text-destructive transition-colors duration-(--duration-fast) ease-standard outline-none hover:bg-destructive/10 focus-visible:shadow-[inset_0_0_0_2px_var(--ring)]"
				onClick={() => setDialog(soleAdmin ? "admin" : "delete")}
			>
				<Trash2 className="size-5" aria-hidden="true" />
				<span className="flex-1">Excluir minha conta</span>
			</button>
			{dialog === "delete" && (
				<ConfirmSheet
					title="Excluir sua conta?"
					description={
						<div>
							<Consequences company={organization?.name} />
						</div>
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
