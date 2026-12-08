import {
	type ProjectManager,
	projectSortSchema,
	projectSorts,
} from "@bluprint/shared";
import { ChevronRight } from "lucide-react";
import { type Ref, useId } from "react";
import { Button } from "@/components/ui/button";
import {
	DrawerBody,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
	clearFilters,
	countActiveFilters,
	type ProjectsFilters,
} from "../../filters";
import { managerName } from "../manager/managerName";
import { StatusFilter } from "../StatusFilter";
import { SORT_LABELS } from "../sortLabels";

function filterCountText(count: number) {
	if (count === 0) return "Nenhum filtro ativo";
	return count === 1 ? "1 filtro ativo" : `${count} filtros ativos`;
}

interface ManagerFieldProps {
	ref: Ref<HTMLButtonElement>;
	value: string;
	onClick: () => void;
}

function ManagerField({ ref, value, onClick }: ManagerFieldProps) {
	return (
		<div className="grid gap-(--space-1)">
			<span aria-hidden="true" className="text-sm font-medium">
				Gerente
			</span>
			<button
				ref={ref}
				type="button"
				aria-label={`Gerente: ${value}`}
				onClick={onClick}
				className="flex min-h-(--tap-min) w-full min-w-0 items-center gap-(--space-3) rounded-lg border border-input px-(--space-3) text-left outline-none transition-colors duration-(--duration-fast) ease-standard hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<span className="min-w-0 flex-1 truncate">{value}</span>
				<ChevronRight
					aria-hidden="true"
					className="size-5 shrink-0 text-muted-foreground"
				/>
			</button>
		</div>
	);
}

interface FiltersSheetViewProps {
	draft: ProjectsFilters;
	admin: boolean;
	managers: ProjectManager[] | undefined;
	managerFieldRef: Ref<HTMLButtonElement>;
	total: number | undefined;
	onDraftChange: (draft: ProjectsFilters) => void;
	onChooseManager: () => void;
	onApply: () => void;
}

export function FiltersSheetView({
	draft,
	admin,
	managers,
	managerFieldRef,
	total,
	onDraftChange,
	onChooseManager,
	onApply,
}: FiltersSheetViewProps) {
	const statusLabelId = useId();
	const sortLabelId = useId();
	const activeCount = countActiveFilters(draft);

	return (
		<>
			<DrawerHeader>
				<DrawerTitle>Filtros</DrawerTitle>
				<DrawerDescription>{filterCountText(activeCount)}</DrawerDescription>
			</DrawerHeader>
			<DrawerBody>
				<div className="grid gap-(--space-1)">
					<span id={statusLabelId} className="text-sm font-medium">
						Status
					</span>
					<StatusFilter
						aria-labelledby={statusLabelId}
						value={draft.status}
						onChange={(status) => onDraftChange({ ...draft, status })}
					/>
				</div>
				{admin && (
					<ManagerField
						ref={managerFieldRef}
						value={
							draft.manager
								? managerName(draft.manager, managers)
								: "Todos os gerentes"
						}
						onClick={onChooseManager}
					/>
				)}
				<div className="grid gap-(--space-1)">
					<span id={sortLabelId} className="text-sm font-medium">
						Ordenar
					</span>
					<RadioGroup
						aria-labelledby={sortLabelId}
						value={draft.sort}
						onValueChange={(value) =>
							onDraftChange({ ...draft, sort: projectSortSchema.parse(value) })
						}
						className="-mx-(--space-3) w-auto"
					>
						{projectSorts.map((option) => (
							<RadioGroupItem key={option} value={option}>
								{SORT_LABELS[option]}
							</RadioGroupItem>
						))}
					</RadioGroup>
				</div>
			</DrawerBody>
			<DrawerFooter>
				<Button
					variant="outline"
					disabled={activeCount === 0}
					onClick={() => onDraftChange(clearFilters(draft))}
				>
					Limpar filtros
				</Button>
				<Button className="flex-1" onClick={onApply}>
					{total === undefined
						? "Ver obras"
						: `Ver ${total} ${total === 1 ? "obra" : "obras"}`}
				</Button>
			</DrawerFooter>
		</>
	);
}
