import type { Person } from "@bluprint/shared";
import {
	Building,
	Building2,
	CircleCheck,
	Lock,
	Plus,
	Trash2,
	Users,
} from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog, type ConfirmPoint } from "./ConfirmDialog";
import { usePersonAccess } from "./usePersonAccess";

const ADMIN_POINTS: readonly ConfirmPoint[] = [
	{ Icon: Building2, text: "Vê e muda todas as obras" },
	{ Icon: Users, text: "Adiciona e remove pessoas" },
	{ Icon: Plus, text: "Cria obras" },
];

function removalPoints(projects: number): ConfirmPoint[] {
	return [
		{
			Icon: Building,
			text:
				projects === 0
					? "Não está em nenhuma obra"
					: `Sai de ${projects} ${projects === 1 ? "obra" : "obras"}`,
		},
		{ Icon: Lock, text: "Perde o acesso ao BluPrint" },
		{ Icon: CircleCheck, text: "O que fez continua no histórico" },
	];
}

export function AccessSection({ person }: { person: Person }) {
	const [dialog, setDialog] = useState<"admin" | "remove" | null>(null);
	const close = () => setDialog(null);
	const { makeAdmin, removeFromOrganization } = usePersonAccess(person, close);
	const admin = person.role === "admin";
	const promoteButton = useRef<HTMLButtonElement>(null);
	const removeButton = useRef<HTMLButtonElement>(null);

	return (
		<section
			aria-label="Acesso"
			className="flex flex-wrap gap-(--space-3) border-t border-border pt-(--space-6)"
		>
			{!admin && (
				<Button
					ref={promoteButton}
					type="button"
					variant="outline"
					onClick={() => setDialog("admin")}
				>
					Tornar admin
				</Button>
			)}
			<Button
				ref={removeButton}
				type="button"
				variant="destructive"
				onClick={() => setDialog("remove")}
			>
				<Trash2 className="size-4.5" aria-hidden="true" />
				Remover da construtora
			</Button>
			<ConfirmDialog
				open={dialog === "admin"}
				onOpenChange={(open) => setDialog(open ? "admin" : null)}
				title={`Tornar ${person.name} admin?`}
				points={ADMIN_POINTS}
				pending={makeAdmin.isPending}
				returnFocus={promoteButton}
				action={(size, className) => (
					<Button
						type="button"
						size={size}
						className={className}
						disabled={makeAdmin.isPending}
						onClick={() => makeAdmin.mutate()}
					>
						{makeAdmin.isPending && <Spinner aria-hidden />}
						Tornar admin
					</Button>
				)}
			/>
			<ConfirmDialog
				open={dialog === "remove"}
				onOpenChange={(open) => setDialog(open ? "remove" : null)}
				title={`Remover ${person.name} da construtora?`}
				points={removalPoints(person.projects.length)}
				pending={removeFromOrganization.isPending}
				returnFocus={removeButton}
				action={(size, className) => (
					<Button
						type="button"
						variant="destructive"
						size={size}
						className={className}
						disabled={removeFromOrganization.isPending}
						onClick={() => removeFromOrganization.mutate()}
					>
						{removeFromOrganization.isPending ? (
							<Spinner aria-hidden />
						) : (
							<Trash2 className="size-4.5" aria-hidden="true" />
						)}
						Remover
					</Button>
				)}
			/>
		</section>
	);
}
