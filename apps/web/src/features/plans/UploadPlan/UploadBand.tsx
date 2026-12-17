import { useQuery } from "@tanstack/react-query";
import { FileText, Image } from "lucide-react";
import type { ReactNode } from "react";
import { BackLink, PageBand } from "@/components/PageBand";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { locationQueryOptions } from "@/features/structure/api/reads";
import { cn } from "@/lib/utils";
import type { UploadProblem } from "./file/openedFile";
import { ProblemLine } from "./file/ProblemLine";

function LocationBackLink({
	projectId,
	locationId,
}: {
	projectId: string;
	locationId: string;
}) {
	const location = useQuery(locationQueryOptions(projectId, locationId));
	return (
		<BackLink
			to="/projects/$projectId/locations/$locationId"
			params={{ projectId, locationId }}
			className={cn(location.data?.type === "unit" && "font-mono")}
		>
			{/* Browsers drop a click whose pressed node is removed or whose release lands outside the link, which a name replacing the skeleton mid-press would cause. */}
			<span className="min-w-12">
				{location.isPending ? (
					<Skeleton className="pointer-events-none h-4 w-12" />
				) : (
					(location.data?.name ?? "Local")
				)}
			</span>
		</BackLink>
	);
}

export type BandFile = { name: string; kind: "pdf" | "image"; pages?: number };

function FileLine({
	file,
	onSwap,
	disabled,
}: {
	file: BandFile;
	onSwap: () => void;
	disabled: boolean;
}) {
	const Icon = file.kind === "pdf" ? FileText : Image;
	return (
		<div className="flex min-w-0 items-center gap-(--space-2) text-sm text-muted-foreground">
			<Icon className="size-4 shrink-0" aria-hidden="true" />
			<span className="flex min-w-0">
				<span className="truncate">{file.name}</span>
				{file.pages !== undefined && (
					<span className="shrink-0 whitespace-pre">
						{` · ${file.pages} ${file.pages === 1 ? "página" : "páginas"}`}
					</span>
				)}
			</span>
			<Button
				type="button"
				variant="link"
				className="h-(--tap-min) shrink-0 px-(--space-2)"
				disabled={disabled}
				onClick={onSwap}
			>
				Trocar
			</Button>
		</div>
	);
}

export function UploadBand({
	projectId,
	locationId,
	file,
	problem,
	onSwap,
	swapDisabled = false,
}: {
	projectId: string;
	locationId: string | undefined;
	file: BandFile | null;
	problem: UploadProblem | null;
	onSwap: () => void;
	swapDisabled?: boolean;
}): ReactNode {
	return (
		<PageBand>
			{locationId ? (
				<LocationBackLink projectId={projectId} locationId={locationId} />
			) : (
				<BackLink to="/projects/$projectId" params={{ projectId }}>
					Obra
				</BackLink>
			)}
			<h1 className="text-[1.75rem] leading-[1.15] font-semibold tracking-tight md:text-4xl">
				Subir planta
			</h1>
			{file && <FileLine file={file} onSwap={onSwap} disabled={swapDisabled} />}
			{file && problem && <ProblemLine problem={problem} />}
		</PageBand>
	);
}
