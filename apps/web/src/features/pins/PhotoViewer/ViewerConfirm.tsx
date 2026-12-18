import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export type Question = "replace" | "delete" | "leave";

const TEXT: Record<Question, { title: string; body: string; confirm: string }> =
	{
		delete: {
			title: "Apagar esta foto?",
			body: "A foto sai do pin.",
			confirm: "Apagar",
		},
		leave: {
			title: "Sair sem salvar?",
			body: "A foto editada ainda não foi salva e vai se perder.",
			confirm: "Sair sem salvar",
		},
		replace: {
			title: "Trocar esta foto?",
			body: "Você escolhe outra foto no lugar desta.",
			confirm: "Escolher outra",
		},
	};

export function ViewerConfirm({
	question,
	onCancel,
	onConfirm,
}: {
	question: Question | null;
	onCancel: () => void;
	onConfirm: (question: Question) => void;
}) {
	const text = question ? TEXT[question] : null;
	return (
		<AlertDialog
			open={question !== null}
			onOpenChange={(open) => !open && onCancel()}
		>
			<AlertDialogContent>
				<AlertDialogTitle>{text?.title}</AlertDialogTitle>
				<AlertDialogDescription>{text?.body}</AlertDialogDescription>
				<AlertDialogFooter>
					<AlertDialogCancel asChild>
						<Button type="button" variant="outline" size="lg">
							Cancelar
						</Button>
					</AlertDialogCancel>
					<Button
						type="button"
						size="lg"
						variant={
							question === "delete" || question === "leave"
								? "destructive"
								: "default"
						}
						onClick={() => question && onConfirm(question)}
					>
						{text?.confirm}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
