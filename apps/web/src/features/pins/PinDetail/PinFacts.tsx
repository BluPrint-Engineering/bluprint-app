import { Lock } from "lucide-react";
import type { ReactNode } from "react";

export function PinFacts({
	room,
	disciplineName,
	disciplineColor,
	company,
	planName,
}: {
	room: string;
	disciplineName: string;
	disciplineColor: string;
	company: string;
	planName: string;
}) {
	return (
		<dl className="rounded-xl bg-card px-(--space-4) shadow-(--ring-hairline)">
			<Fact label="Cômodo" value={room} />
			<Fact
				label="Disciplina"
				value={<DisciplineName name={disciplineName} color={disciplineColor} />}
			/>
			<Fact label="Empresa" value={company} />
			<Fact label="Planta" value={planName} />
		</dl>
	);
}

export function LockedFacts({
	disciplineName,
	disciplineColor,
}: {
	disciplineName: string;
	disciplineColor: string;
}) {
	return (
		<dl className="rounded-xl bg-card px-(--space-4) shadow-(--ring-hairline)">
			<Fact
				label="Disciplina"
				value={
					<DisciplineName
						name={disciplineName}
						color={disciplineColor}
						locked
					/>
				}
			/>
			<Fact label="Posição" value={<Locked phrase="Travada na planta" />} />
		</dl>
	);
}

function DisciplineName({
	name,
	color,
	locked,
}: {
	name: string;
	color: string;
	locked?: boolean;
}) {
	return (
		<span className="inline-flex items-center gap-2">
			<span
				aria-hidden="true"
				className="size-2.5 shrink-0 rounded-full"
				style={{ backgroundColor: color }}
			/>
			{name}
			{locked && <Locked />}
		</span>
	);
}

function Locked({ phrase = "Travada" }: { phrase?: string }) {
	return (
		<span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
			<Lock className="size-3.5" aria-hidden="true" />
			{phrase}
		</span>
	);
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="flex min-h-11 items-center justify-between gap-(--space-3) border-b border-border py-2 last:border-b-0">
			<dt className="text-sm text-muted-foreground">{label}</dt>
			<dd className="text-right text-base font-medium">{value}</dd>
		</div>
	);
}
