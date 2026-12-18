import { MapPin } from "lucide-react";
import { BottomBar } from "@/components/BottomBar";
import { PinMarker } from "@/components/PinMarker";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { MOVE_CANCEL, moveHint, moveHintTouch, movingTitle } from "./moveText";
import type { MoveFlow, Moving } from "./useMoveFlow";

export function MoveHint({ number }: { number: number }) {
	const desktop = useIsDesktop();
	return (
		<p
			role="status"
			className={
				desktop
					? "pointer-events-none absolute top-14 left-3 inline-flex min-h-9 items-center gap-2 rounded-full bg-primary px-3 text-sm font-medium text-primary-foreground shadow-(--shadow-sm)"
					: "sr-only"
			}
		>
			{desktop && <MapPin className="size-4" aria-hidden="true" />}
			{desktop ? moveHint(number) : moveHintTouch(number)}
		</p>
	);
}

export function MoveBar({
	flow,
	moving,
	color,
	className,
}: {
	flow: Pick<MoveFlow, "busy" | "error" | "cancel">;
	moving: Moving;
	color: string;
	className?: string;
}) {
	const desktop = useIsDesktop();
	const { busy, error, cancel: onCancel } = flow;
	const { pin } = moving;
	const panel = (
		<div className="grid min-w-0 flex-1 gap-(--space-2)">
			<div className="flex items-center gap-(--space-3)">
				<PinMarker number={pin.number} color={color} size={28} />
				<h2 className="text-lg font-semibold tracking-tight">
					{movingTitle(pin.number)}
				</h2>
			</div>
			<p className="text-base leading-snug">{pin.title}</p>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					<TextLines>{error}</TextLines>
				</p>
			)}
			<Button
				type="button"
				variant="outline"
				size={desktop ? "default" : "lg"}
				aria-disabled={busy || undefined}
				className="w-full aria-disabled:opacity-50"
				onClick={() => {
					if (!busy) onCancel();
				}}
			>
				{MOVE_CANCEL}
			</Button>
		</div>
	);
	if (desktop) return <div className={className}>{panel}</div>;
	return <BottomBar>{panel}</BottomBar>;
}
