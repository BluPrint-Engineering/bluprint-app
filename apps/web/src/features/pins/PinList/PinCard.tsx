import { Camera, Check } from "lucide-react";
import { PinMarker } from "@/components/PinMarker";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { PinListItem } from "../api/pins";

export function PinCard({
	pin,
	color,
	details,
	onOpen,
}: {
	pin: PinListItem;
	color: string;
	details: string;
	onOpen: (pinId: string) => void;
}) {
	const done = pin.status === "completed";
	return (
		<li>
			<button
				type="button"
				onClick={() => onOpen(pin.id)}
				className="grid w-full gap-(--space-2) rounded-xl bg-card px-(--space-4) pt-(--space-4) pb-(--space-3) text-left shadow-(--ring-hairline) focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<div className="grid grid-cols-[28px_minmax(0,1fr)] items-start gap-(--space-3)">
					<PinMarker number={pin.number} color={color} done={done} size={28} />
					<div className="min-w-0">
						<p
							className={cn(
								"truncate text-base leading-snug font-medium",
								done && "text-muted-foreground",
							)}
						>
							{pin.title}
						</p>
						{details && (
							<p className="mt-0.5 text-sm text-muted-foreground">{details}</p>
						)}
					</div>
				</div>
				{(pin.photoCount > 0 || done) && (
					<div className="flex min-h-6 items-center justify-between gap-(--space-3) pl-10">
						{pin.photoCount > 0 ? (
							<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
								<Camera className="size-4" aria-hidden="true" />
								{pin.photoCount}
								<span className="sr-only">
									{pin.photoCount === 1 ? " foto" : " fotos"}
								</span>
							</span>
						) : (
							<span />
						)}
						{done && (
							<Badge variant="neutral">
								<Check aria-hidden="true" />
								Concluído
							</Badge>
						)}
					</div>
				)}
			</button>
		</li>
	);
}
