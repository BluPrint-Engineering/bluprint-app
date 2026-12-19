import type { LocationDetail } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { DisciplineDot } from "@/components/DisciplineDot";
import { HelpTip } from "@/components/HelpTip";
import { SectionFailure, SectionSkeleton } from "@/components/SectionLoad";
import { Skeleton } from "@/components/ui/skeleton";
import { locationPendingPinsQueryOptions } from "@/features/pins";
import { refetchUnlessJustRead } from "@/lib/api";
import { firstLoadState } from "@/lib/firstLoadState";
import { disciplinesQueryOptions } from "../api/disciplines";

const TITLE = "Pendentes";

function DisciplineTile({
	name,
	color,
	count,
}: {
	name: string;
	color: string | null;
	count: number | undefined;
}) {
	return (
		<div className="grid content-start gap-(--space-1) rounded-xl bg-card p-(--space-4) shadow-(--ring-hairline)">
			<dt className="flex min-w-0 items-center gap-(--space-2) text-sm font-medium">
				<DisciplineDot color={color} />
				<span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
			</dt>
			<dd className="text-3xl leading-[1.1] font-semibold tracking-tight tabular-nums">
				{count === undefined ? (
					<Skeleton aria-hidden className="my-1 h-7 w-10" />
				) : (
					<>
						{count}
						<span className="sr-only">
							{count === 1 ? " pendente" : " pendentes"}
						</span>
					</>
				)}
			</dd>
		</div>
	);
}

function PendingTiles({
	projectId,
	location,
}: {
	projectId: string;
	location: LocationDetail;
}) {
	const counts = useQuery(
		locationPendingPinsQueryOptions(projectId, location.id),
	);
	const catalog = useQuery({
		...disciplinesQueryOptions(projectId),
		refetchOnMount: refetchUnlessJustRead,
	});
	const loaded = counts.data;
	const shown = location.disciplines.filter(
		({ id, applies }) => applies || (loaded?.get(id) ?? 0) > 0,
	);

	if (!loaded) {
		const state = firstLoadState(counts);
		if (state !== "loading")
			return (
				<SectionFailure
					state={state}
					what="os pendentes"
					onRetry={() => void counts.refetch()}
				/>
			);
		if (shown.length === 0)
			return <SectionSkeleton label="Carregando pendentes" />;
	} else if (shown.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">Nenhum pin pendente.</p>
		);
	}

	return (
		<dl
			aria-busy={loaded ? undefined : true}
			className="grid grid-cols-2 gap-(--space-3) md:grid-cols-3 lg:grid-cols-4"
		>
			{shown.map(({ id, name }) => (
				<DisciplineTile
					key={id}
					name={name}
					color={
						catalog.data?.items.find((discipline) => discipline.id === id)
							?.color ?? null
					}
					count={loaded ? (loaded.get(id) ?? 0) : undefined}
				/>
			))}
		</dl>
	);
}

export function PendingByDiscipline({
	projectId,
	location,
}: {
	projectId: string;
	location: LocationDetail;
}) {
	const headingId = useId();

	return (
		<section
			aria-labelledby={headingId}
			className="grid content-start gap-(--space-3)"
		>
			<HelpTip
				section={TITLE}
				title={
					<h2 id={headingId} className="text-lg font-semibold tracking-tight">
						{TITLE}
					</h2>
				}
			>
				<p>Soma os pins pendentes de cada disciplina.</p>
				<p>Conta os da planta dela, os da Geral e os da revisão anterior.</p>
			</HelpTip>
			<PendingTiles projectId={projectId} location={location} />
		</section>
	);
}
