import type { ReactNode } from "react";
import { BackLink } from "@/components/PageBand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { overContractedMessage } from "./reservationDrafts";
import type { Failure } from "./useReservationDrafts";

function deliveredMessage(name: string) {
	return `A obra “${name}” foi entregue enquanto você editava e saiu da lista. As outras reservas continuam aqui: confira e salve de novo.`;
}

function Heading() {
	return (
		<div className="grid gap-1 md:gap-(--space-2)">
			<BackLink to="/projects" activeOptions={{ exact: true }}>
				Obras
			</BackLink>
			<div className="grid gap-(--space-2)">
				<h1 className="text-[1.75rem] leading-[1.15] font-semibold tracking-tight md:text-4xl md:leading-[1.15]">
					Unidades
				</h1>
				<p className="text-sm leading-normal text-balance text-muted-foreground">
					A reserva de cada obra sai das unidades contratadas. O que sobra fica
					livre.
				</p>
			</div>
		</div>
	);
}

export function Frame({ children }: { children: ReactNode }) {
	return (
		<main className="mx-auto w-full max-w-(--content-max-wide) flex-1 px-(--page-pad) pt-(--space-2) pb-[calc(var(--space-8)+var(--bottom-bar-height))] md:px-(--page-pad-desktop) md:pt-(--space-8) md:pb-(--space-12)">
			<div className="grid max-w-3xl gap-(--space-5)">
				<Heading />
				{children}
			</div>
		</main>
	);
}

export function ReservationAlert({
	excess,
	failure,
}: {
	excess: number;
	failure: Failure | undefined;
}) {
	if (excess > 0) {
		return (
			<Alert variant="destructive">
				<AlertDescription>{overContractedMessage(excess)}</AlertDescription>
			</Alert>
		);
	}
	if (failure?.kind === "over-contracted") {
		return (
			<Alert variant="destructive">
				<AlertDescription>
					{overContractedMessage(failure.excess)}
				</AlertDescription>
			</Alert>
		);
	}
	if (failure?.kind === "delivered") {
		return (
			<Alert variant="destructive">
				<AlertDescription>{deliveredMessage(failure.name)}</AlertDescription>
			</Alert>
		);
	}
	return null;
}
