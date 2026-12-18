import type { Pin } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft } from "lucide-react";
import type { Ref } from "react";
import { LoadFailure } from "@/components/LoadFailure";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { firstLoadState } from "@/lib/firstLoadState";
import { cn } from "@/lib/utils";
import { pinQueryOptions } from "../api/pins";
import { PinComments } from "./Comments/PinComments";
import { PinMenu } from "./delete/PinMenu";
import { PinActions } from "./PinActions";
import { PinFacts } from "./PinFacts";
import { PinPhotos } from "./PinPhotos";

export interface PinNames {
	room: string;
	disciplineName: string;
	disciplineColor: string;
	company: string;
	planName: string;
}

export function namesOf(
	pin: Pick<Pin, "roomId" | "contractorId">,
	lookup: {
		rooms: ReadonlyMap<string, string>;
		disciplineName: string;
		disciplineColor: string;
		contractors: ReadonlyMap<string, string>;
		planName: string;
	},
): PinNames {
	const room =
		pin.roomId === null
			? "Não se aplica"
			: (lookup.rooms.get(pin.roomId) ?? "Cômodo removido");
	const company =
		pin.contractorId === null
			? "Sem empresa"
			: (lookup.contractors.get(pin.contractorId) ?? "Empresa removida");
	return {
		room,
		disciplineName: lookup.disciplineName,
		disciplineColor: lookup.disciplineColor,
		company,
		planName: lookup.planName,
	};
}

export function PinDetail({
	projectId,
	pinId,
	names,
	canEdit,
	editRef,
	onBack,
	onEdit,
}: {
	projectId: string;
	pinId: string;
	names: (pin: Pin) => PinNames;
	canEdit: boolean;
	editRef?: Ref<HTMLButtonElement>;
	onBack: () => void;
	onEdit: () => void;
}) {
	const query = useQuery(pinQueryOptions(projectId, pinId));
	const pin = query.data;

	return (
		<section
			aria-labelledby="pin-detail-title"
			className={cn(
				"grid content-start gap-(--space-4)",
				pin && canEdit && "max-md:pb-(--bottom-bar-height)",
			)}
		>
			<div className="flex items-center justify-between gap-(--space-3)">
				<BackToPins onBack={onBack} />
				{pin && canEdit && (
					<PinMenu projectId={projectId} pin={pin} onDeleted={onBack} />
				)}
			</div>
			{pin ? (
				<PinBody
					projectId={projectId}
					pin={pin}
					names={names(pin)}
					canEdit={canEdit}
					{...(editRef === undefined ? {} : { editRef })}
					onEdit={onEdit}
					onGone={onBack}
				/>
			) : (
				<PinReadState query={query} />
			)}
		</section>
	);
}

export function BackToPins({ onBack }: { onBack: () => void }) {
	return (
		<button
			type="button"
			onClick={onBack}
			className="inline-flex min-h-11 items-center gap-1 justify-self-start text-base font-medium"
		>
			<ChevronLeft className="size-5" aria-hidden="true" />
			Pins
		</button>
	);
}

function PinReadState({
	query,
}: {
	query: {
		isError: boolean;
		isFetching: boolean;
		fetchStatus: "fetching" | "paused" | "idle";
		refetch: () => unknown;
	};
}) {
	const state = firstLoadState(query);
	if (state === "loading") {
		return (
			<div role="status" aria-busy="true" aria-label="Carregando pin">
				<Skeleton className="h-40 w-full rounded-xl" />
			</div>
		);
	}
	return (
		<LoadFailure
			state={state}
			title="Não foi possível abrir o pin"
			onRetry={() => void query.refetch()}
		/>
	);
}

function PinBody({
	projectId,
	pin,
	names,
	canEdit,
	editRef,
	onEdit,
	onGone,
}: {
	projectId: string;
	pin: Pin;
	names: PinNames;
	canEdit: boolean;
	editRef?: Ref<HTMLButtonElement>;
	onEdit: () => void;
	onGone: () => void;
}) {
	const done = pin.status === "completed";
	return (
		<>
			<div className="flex items-center gap-(--space-3)">
				<h2
					id="pin-detail-title"
					className="flex-1 text-lg font-semibold tracking-tight"
				>
					Pin {pin.number}
				</h2>
				{done ? (
					<Badge variant="neutral">
						<Check aria-hidden="true" />
						Concluído
					</Badge>
				) : (
					<Badge variant="primary">Pendente</Badge>
				)}
			</div>
			<p className="text-lg leading-snug font-medium">{pin.title}</p>
			{pin.description && (
				<p className="text-base text-muted-foreground">{pin.description}</p>
			)}
			<PinPhotos projectId={projectId} pin={pin} canEdit={canEdit} />
			<PinFacts
				room={names.room}
				disciplineName={names.disciplineName}
				disciplineColor={names.disciplineColor}
				company={names.company}
				planName={names.planName}
			/>
			{canEdit && (
				<PinActions
					projectId={projectId}
					pin={pin}
					{...(editRef === undefined ? {} : { editRef })}
					onEdit={onEdit}
					onGone={onGone}
				/>
			)}
			<PinComments
				key={pin.id}
				projectId={projectId}
				pinId={pin.id}
				canComment={canEdit}
				onGone={onGone}
			/>
		</>
	);
}
