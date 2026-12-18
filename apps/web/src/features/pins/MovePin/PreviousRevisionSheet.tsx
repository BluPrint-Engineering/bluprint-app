import type { Plan } from "@bluprint/shared";
import { useQueries, useQuery } from "@tanstack/react-query";
import { MoveRight } from "lucide-react";
import { LoadFailure } from "@/components/LoadFailure";
import { PinMarker } from "@/components/PinMarker";
import { Button } from "@/components/ui/button";
import {
	Drawer,
	DrawerBody,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { disciplinesQueryOptions } from "@/features/structure/api/reads";
import type { MovablePin } from "../api/movePin";
import { type PinListItem, planPinsQueryOptions } from "../api/pins";
import { pinColorOf } from "../PinList/pinColor";
import {
	pendingText,
	REVISION_EMPTY,
	REVISION_LOAD_FAILED,
	REVISION_TITLE,
	revisionIntro,
} from "./moveText";

interface RevisionPin {
	pin: PinListItem;
	revision: Plan;
}

function RevisionPins({
	projectId,
	revisions,
	onMove,
}: {
	projectId: string;
	revisions: readonly Plan[];
	onMove: (pin: MovablePin) => void;
}) {
	const reads = useQueries({
		queries: revisions.map(({ id }) => planPinsQueryOptions(projectId, id)),
	});
	const disciplines = useQuery(disciplinesQueryOptions(projectId));
	const colorOf = pinColorOf(disciplines.data?.items ?? []);
	const failed = reads.some(({ isError }) => isError);
	if (failed) {
		return (
			<LoadFailure
				state="failed"
				title={REVISION_LOAD_FAILED}
				onRetry={() => {
					for (const read of reads) void read.refetch();
				}}
			/>
		);
	}
	if (reads.some(({ data }) => !data)) {
		return (
			<div role="status" aria-busy="true" aria-label="Carregando pins">
				<Skeleton className="h-24 w-full rounded-xl" />
			</div>
		);
	}
	const pins = reads.flatMap(({ data }, index): RevisionPin[] => {
		const revision = revisions[index];
		if (!data || !revision) return [];
		return data.items
			.filter(({ status }) => status === "pending")
			.map((pin) => ({ pin, revision }));
	});
	return (
		<>
			<DrawerDescription>{revisionIntro(pins.length)}</DrawerDescription>
			{pins.length === 0 ? (
				<p className="text-base text-muted-foreground">{REVISION_EMPTY}</p>
			) : (
				<ul
					aria-label="Pins da revisão anterior"
					className="grid gap-(--space-3)"
				>
					{pins.map(({ pin, revision }) => (
						<li
							key={pin.id}
							className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-(--space-3) rounded-xl bg-card p-(--space-3) shadow-(--ring-hairline)"
						>
							<PinMarker
								number={pin.number}
								color={colorOf(pin.disciplineId)}
								size={28}
							/>
							<span className="min-w-0">
								<span className="block truncate text-base font-medium">
									{pin.title}
								</span>
								<span className="block truncate text-sm text-muted-foreground">
									{revision.name}
								</span>
							</span>
							<Button
								type="button"
								variant="outline"
								aria-label={`Mover pin ${pin.number}`}
								onClick={() => onMove(pin)}
							>
								<MoveRight aria-hidden="true" />
								Mover
							</Button>
						</li>
					))}
				</ul>
			)}
		</>
	);
}

export function PreviousRevisionSheet({
	projectId,
	revisions,
	pending,
	open,
	onOpenChange,
	onMove,
}: {
	projectId: string;
	revisions: readonly Plan[];
	pending: number;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onMove: (pin: MovablePin) => void;
}) {
	return (
		<Drawer open={open} onOpenChange={onOpenChange}>
			<DrawerContent className="h-auto!">
				<DrawerHeader>
					<DrawerTitle>{REVISION_TITLE}</DrawerTitle>
					<span className="text-sm text-muted-foreground">
						{pendingText(pending)}
					</span>
				</DrawerHeader>
				<DrawerBody>
					<RevisionPins
						projectId={projectId}
						revisions={revisions}
						onMove={onMove}
					/>
				</DrawerBody>
			</DrawerContent>
		</Drawer>
	);
}
