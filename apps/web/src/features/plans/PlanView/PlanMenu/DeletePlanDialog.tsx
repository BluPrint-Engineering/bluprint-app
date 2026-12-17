import type { Plan } from "@bluprint/shared";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { planWriteError, useDeletePlanMutation } from "../../api/planWrites";
import {
	DELETE_FAILED,
	DELETE_FORBIDDEN,
	leavesWithPlanText,
	PLAN_DELIVERED,
	PLAN_GONE,
} from "./planMenuText";

const REFUSED = {
	delivered: PLAN_DELIVERED,
	gone: PLAN_GONE,
	forbidden: DELETE_FORBIDDEN,
};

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
				<p className="text-pretty">{leavesWithPlanText(pinCount)}</p>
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
