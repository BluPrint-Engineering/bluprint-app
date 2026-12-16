import type { Contractor, Discipline } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { type ReactNode, type Ref, useId } from "react";
import { HelpTip } from "@/components/HelpTip";
import { Button } from "@/components/ui/button";
import { ContractorRow, type RowActions } from "./ContractorRow";
import {
	contractorCountText,
	DEACTIVATED_HELP,
	NEW_CONTRACTOR,
} from "./contractorsText";

const CARD = "overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)";

function Count({ count }: { count: number }) {
	return (
		<span className="text-sm leading-7 text-muted-foreground">
			<span aria-hidden="true">{count}</span>
			<span className="sr-only">{contractorCountText(count)}</span>
		</span>
	);
}

function Heading({ id, children }: { id: string; children: ReactNode }) {
	return (
		<h2 id={id} className="text-lg font-semibold tracking-tight">
			{children}
		</h2>
	);
}

export function ContractorList({
	contractors,
	disciplines,
	actionsOf,
	onCreate,
	createRef,
}: {
	contractors: readonly Contractor[];
	disciplines: readonly Discipline[];
	actionsOf: (contractor: Contractor) => RowActions | undefined;
	onCreate?: (() => void) | undefined;
	createRef?: Ref<HTMLButtonElement> | undefined;
}) {
	const activeId = useId();
	const inactiveId = useId();
	const active = contractors.filter((contractor) => contractor.active);
	const inactive = contractors.filter((contractor) => !contractor.active);
	const row = (contractor: Contractor) => (
		<ContractorRow
			key={contractor.id}
			contractor={contractor}
			disciplines={disciplines}
			actions={actionsOf(contractor)}
		/>
	);

	return (
		<div className="grid max-w-176 gap-(--space-6) md:gap-(--space-8)">
			<section aria-labelledby={activeId} className="grid gap-(--space-3)">
				<div className="flex items-center justify-between gap-(--space-3)">
					<Heading id={activeId}>Ativas</Heading>
					<Count count={active.length} />
				</div>
				<div className={CARD}>
					{active.length > 0 ? (
						<ul>{active.map(row)}</ul>
					) : (
						<p className="px-(--space-4) py-(--space-4) text-sm text-muted-foreground">
							Nenhuma empresa ativa.
						</p>
					)}
					{onCreate && (
						<div className="border-t border-border px-(--space-2) py-(--space-1)">
							<Button
								ref={createRef}
								type="button"
								variant="ghost"
								size="lg"
								className="text-primary"
								onClick={onCreate}
							>
								<Plus aria-hidden="true" />
								{NEW_CONTRACTOR}
							</Button>
						</div>
					)}
				</div>
			</section>
			{inactive.length > 0 && (
				<section aria-labelledby={inactiveId} className="grid gap-(--space-3)">
					<div className="flex items-start justify-between gap-(--space-3)">
						<HelpTip
							section="Desativadas"
							className="min-w-0 flex-1"
							title={<Heading id={inactiveId}>Desativadas</Heading>}
						>
							<ul className="grid gap-(--space-1)">
								{DEACTIVATED_HELP.map((line) => (
									<li key={line}>{line}</li>
								))}
							</ul>
						</HelpTip>
						<Count count={inactive.length} />
					</div>
					<ul className={CARD}>{inactive.map(row)}</ul>
				</section>
			)}
		</div>
	);
}
