import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { projectManagersQueryOptions } from "../api";
import { STATUS_FILTER_LABELS } from "../components/statusLabels";
import { DEFAULT_FILTERS, type ProjectsFilters } from "../filters";
import { managerName } from "./manager/managerName";

interface ActiveFilterChipsProps {
	filters: ProjectsFilters;
	admin: boolean;
	onFiltersChange: (filters: ProjectsFilters) => void;
}

export function ActiveFilterChips({
	filters,
	admin,
	onFiltersChange,
}: ActiveFilterChipsProps) {
	const { data: managers } = useQuery(projectManagersQueryOptions(admin));
	const chips: { label: string; without: ProjectsFilters }[] = [];
	if (filters.status !== DEFAULT_FILTERS.status) {
		chips.push({
			label: `Status: ${STATUS_FILTER_LABELS[filters.status]}`,
			without: { ...filters, status: DEFAULT_FILTERS.status },
		});
	}
	if (filters.manager) {
		chips.push({
			label: `Gerente: ${managerName(filters.manager, managers)}`,
			without: { ...filters, manager: undefined },
		});
	}
	if (chips.length === 0) return null;

	return (
		<div className="flex flex-wrap gap-(--space-2)">
			{chips.map(({ label, without }) => (
				<button
					key={label}
					type="button"
					aria-label={`Remover filtro ${label}`}
					onClick={() => onFiltersChange(without)}
					className="flex min-h-(--tap-min) max-w-full items-center gap-(--space-2) rounded-full bg-accent px-(--space-4) text-sm font-medium text-accent-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					<span className="min-w-0 truncate">{label}</span>
					<X aria-hidden="true" className="size-4 shrink-0" />
				</button>
			))}
		</div>
	);
}
