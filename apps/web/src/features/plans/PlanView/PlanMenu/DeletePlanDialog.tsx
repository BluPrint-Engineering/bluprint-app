import type { Plan } from "@bluprint/shared";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { planWriteError, useDeletePlanMutation } from "../../api/planWrites";
import {
	DELETE_FAILED,
	DELETE_FORBIDDEN,
	NO_PINS,
	PHOTOS_TOO,
	PINS_UNKNOWN,
	PLAN_DELIVERED,
	PLAN_GONE,
	pinsLeaveText,
} from "./planMenuText";

const REFUSED = {
	delivered: PLAN_DELIVERED,
	gone: PLAN_GONE,
	forbidden: DELETE_FORBIDDEN,
};

function LeavesWith({ pinCount }: { pinCount: number | undefined }) {
	if (pinCount === undefined)
		return <p className="text-pretty">{PINS_UNKNOWN}</p>;
	if (pinCount === 0) {
		return <p className="text-pretty text-muted-foreground">{NO_PINS}</p>;
	}
	const rows = [
		{ Icon: Trash2, text: pinsLeaveText(pinCount) },
		{ Icon: Camera, text: PHOTOS_TOO },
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

export function DeletePlanDialog({
	projectId,
	plan,
	pinCount,
	onClose,
	onDeleted,
	returnFocus,
}: {
	projectId: string;
	plan: Pick<Plan, "id" | "name">;
	pinCount: number | undefined;
	onClose: () => void;
	onDeleted: () => void;
	returnFocus: () => HTMLElement | null;
}) {
	const remove = useDeletePlanMutation(projectId);
	const failed = remove.isError && planWriteError(remove.error) === "other";

	function confirm() {
		remove.mutate(plan.id, {
			onSuccess: () => {
				toast(`Planta ${plan.name} apagada.`);
				onDeleted();
			},
			onError: (error) => {
				const kind = planWriteError(error);
				if (kind === "other" || kind === "invalid") return;
				toast(REFUSED[kind]);
				if (kind === "gone") onDeleted();
				else onClose();
			},
		});
	}

	return (
		<ConfirmSheet
			title={`Apagar a planta ${plan.name}?`}
			description={
				<div>
					<LeavesWith pinCount={pinCount} />
				</div>
			}
			failure={
				failed && (
					<Alert variant="destructive">
						<AlertDescription>{DELETE_FAILED}</AlertDescription>
					</Alert>
				)
			}
			action={(size, className) => (
				<Button
					type="button"
					variant="destructive"
					size={size}
					className={className}
					disabled={remove.isPending}
					onClick={confirm}
				>
					{remove.isPending ? (
						<Spinner aria-hidden />
					) : (
						<Trash2 aria-hidden="true" />
					)}
					{remove.isPending ? "Apagando…" : "Apagar planta"}
				</Button>
			)}
			pending={remove.isPending}
			onOpenChange={(open) => {
				if (!open && !remove.isPending) onClose();
			}}
			onCloseAutoFocus={(event) => {
				event.preventDefault();
				returnFocus()?.focus();
			}}
		/>
	);
}
