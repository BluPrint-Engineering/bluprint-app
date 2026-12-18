import type { Plan, Room } from "@bluprint/shared";
import { useQueries, useQuery } from "@tanstack/react-query";
import { MoveRight } from "lucide-react";
import { LoadFailure } from "@/components/LoadFailure";
import { PinMarker } from "@/components/PinMarker";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Drawer,
	DrawerBody,
	DrawerContent,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { contractorsQueryOptions } from "@/features/contractors/api";
import { disciplinesQueryOptions } from "@/features/structure/api/reads";
import { useIsDesktop } from "@/lib/useIsDesktop";
import type { MovablePin } from "../api/movePin";
import { type PinListItem, planPinsQueryOptions } from "../api/pins";
import { pinColorOf } from "../PinList/pinColor";
import { pinDetails } from "../PinList/pinDetails";
import {
	REVISION_EMPTY,
	REVISION_FOOTER,
	REVISION_LOAD_FAILED,
	REVISION_TITLE,
	savedOn,
} from "./moveText";

interface Group {
	revision: Plan;
	pins: PinListItem[];
}

function RevisionPins({
	projectId,
	revisions,
	rooms,
	onMove,
}: {
	projectId: string;
	revisions: readonly Plan[];
	rooms: readonly Room[];
	onMove: (pin: MovablePin) => void;
}) {
	const reads = useQueries({
		queries: revisions.map(({ id }) => planPinsQueryOptions(projectId, id)),
	});
	const disciplines = useQuery(disciplinesQueryOptions(projectId));
	const contractors = useQuery(contractorsQueryOptions(projectId));
	const colorOf = pinColorOf(disciplines.data?.items ?? []);
	const lookup = {
		rooms: new Map(rooms.map(({ id, name }) => [id, name])),
		disciplines: undefined,
		contractors: new Map(
			(contractors.data?.items ?? []).map(({ id, name }) => [id, name]),
		),
	};
	if (reads.some(({ isError }) => isError)) {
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
	const groups = reads.flatMap(({ data }, index): Group[] => {
		const revision = revisions[index];
		const pins = data?.items.filter(({ status }) => status === "pending");
		return revision && pins?.length ? [{ revision, pins }] : [];
	});
	if (groups.length === 0) {
		return <p className="text-base text-muted-foreground">{REVISION_EMPTY}</p>;
	}
	return (
		<>
			{groups.map(({ revision, pins }) => (
				<section key={revision.id} className="grid gap-(--space-3)">
					<div>
						<h3 className="text-base font-semibold">{revision.name}</h3>
						<p className="text-sm text-muted-foreground">
							{savedOn(revision.supersededAt ?? revision.uploadedAt)}
						</p>
					</div>
					<ul aria-label={revision.name} className="grid gap-(--space-3)">
						{pins.map((pin) => (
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
										{pinDetails(pin, lookup)}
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
				</section>
			))}
			<p className="text-sm text-muted-foreground">{REVISION_FOOTER}</p>
		</>
	);
}

export function PreviousRevisionSheet({
	projectId,
	revisions,
	rooms,
	open,
	onOpenChange,
	onMove,
}: {
	projectId: string;
	revisions: readonly Plan[];
	rooms: readonly Room[];
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onMove: (pin: MovablePin) => void;
}) {
	const desktop = useIsDesktop();
	const pins = (
		<RevisionPins
			projectId={projectId}
			revisions={revisions}
			rooms={rooms}
			onMove={onMove}
		/>
	);
	if (desktop) {
		return (
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent className="max-h-[80dvh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>{REVISION_TITLE}</DialogTitle>
					</DialogHeader>
					{pins}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
						>
							Fechar
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		);
	}
	return (
		<Drawer open={open} onOpenChange={onOpenChange}>
			<DrawerContent className="h-auto!">
				<DrawerHeader>
					<DrawerTitle>{REVISION_TITLE}</DrawerTitle>
				</DrawerHeader>
				<DrawerBody>{pins}</DrawerBody>
			</DrawerContent>
		</Drawer>
	);
}
