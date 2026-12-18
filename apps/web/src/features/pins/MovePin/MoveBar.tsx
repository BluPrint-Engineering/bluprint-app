import { BottomBar } from "@/components/BottomBar";
import { Button } from "@/components/ui/button";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { MOVE_CANCEL, moveInstruction } from "./moveText";
import type { MoveFlow, Moving } from "./useMoveFlow";

export function MoveBar({
	flow,
	moving,
	className,
}: {
	flow: Pick<MoveFlow, "busy" | "error" | "cancel">;
	moving: Moving;
	className?: string;
}) {
	const { busy, error, cancel: onCancel } = flow;
	const desktop = useIsDesktop();
	const text = (
		<div className="min-w-0 flex-1">
			<p role="status" className="text-base font-medium">
				{moveInstruction(moving.pin.number, moving.to.name)}
			</p>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{error}
				</p>
			)}
		</div>
	);
	const cancel = (
		<Button
			type="button"
			variant="outline"
			size={desktop ? "default" : "lg"}
			aria-disabled={busy || undefined}
			className="aria-disabled:opacity-50"
			onClick={() => {
				if (!busy) onCancel();
			}}
		>
			{MOVE_CANCEL}
		</Button>
	);
	if (desktop) {
		return (
			<div className={className}>
				<div className="grid gap-(--space-3) rounded-xl bg-card p-(--space-4) shadow-(--ring-hairline)">
					{text}
					{cancel}
				</div>
			</div>
		);
	}
	return (
		<BottomBar>
			{text}
			{cancel}
		</BottomBar>
	);
}
