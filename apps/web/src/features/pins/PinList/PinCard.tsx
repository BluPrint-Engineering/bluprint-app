import { Camera, Check } from "lucide-react";
import { PinMarker } from "@/components/PinMarker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { cn } from "@/lib/utils";
import type { PinListItem } from "../api/pins";
import { usePinStatus } from "../status/usePinStatus";

function CompleteButton({
	projectId,
	pin,
}: {
	projectId: string;
	pin: PinListItem;
}) {
	const desktop = useIsDesktop();
	const status = usePinStatus(projectId);
	return (
		<Button
			type="button"
			variant="outline"
			size={desktop ? "sm" : "default"}
			aria-label={`Concluir pin ${pin.number}`}
			aria-disabled={status.busy || undefined}
			className="relative z-10 aria-disabled:opacity-50"
			onClick={() => status.change(pin, "completed")}
		>
			<Check aria-hidden="true" />
			Concluir
		</Button>
	);
}

function PhotoCount({ count }: { count: number }) {
	if (count === 0) return <span />;
	return (
		<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
			<Camera className="size-4" aria-hidden="true" />
			{count}
			<span className="sr-only">{count === 1 ? " foto" : " fotos"}</span>
		</span>
	);
}

export function PinCard({
	projectId,
	pin,
	color,
	details,
	canComplete,
	onOpen,
}: {
	projectId: string;
	pin: PinListItem;
	color: string;
	details: string;
	canComplete: boolean;
	onOpen: (pinId: string) => void;
}) {
	const done = pin.status === "completed";
	const completable = canComplete && !done;
	return (
		<li className="relative grid rounded-xl bg-card shadow-(--ring-hairline)">
			<button
				type="button"
				onClick={() => onOpen(pin.id)}
				className={cn(
					"grid grid-cols-[28px_minmax(0,1fr)] items-start gap-(--space-3) px-(--space-4) pt-(--space-4) text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50",
					pin.photoCount > 0 || done || completable
						? "pb-(--space-2)"
						: "pb-(--space-3)",
				)}
			>
				<PinMarker number={pin.number} color={color} done={done} size={28} />
				<span className="min-w-0">
					<span
						className={cn(
							"block truncate text-base leading-snug font-medium",
							done && "text-muted-foreground",
						)}
					>
						{pin.title}
					</span>
					{details && (
						<span className="mt-0.5 block text-sm text-muted-foreground">
							{details}
						</span>
					)}
				</span>
			</button>
			{(pin.photoCount > 0 || done || completable) && (
				<div className="flex min-h-6 items-center justify-between gap-(--space-3) pr-(--space-4) pb-(--space-3) pl-[calc(var(--space-4)+28px+var(--space-3))]">
					<PhotoCount count={pin.photoCount} />
					{done && (
						<Badge variant="neutral">
							<Check aria-hidden="true" />
							Concluído
						</Badge>
					)}
					{completable && <CompleteButton projectId={projectId} pin={pin} />}
				</div>
			)}
		</li>
	);
}
