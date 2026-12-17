import { Search, X } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { cn } from "@/lib/utils";
import { ROLE_FILTERS, type RoleFilter } from "./teamPeople";

const FILTER_LABELS: Record<RoleFilter, string> = {
	all: "Todos",
	manager: "Gerente",
	assistant: "Assistente",
};

function TeamSearch({
	value,
	onChange,
	compact,
}: {
	value: string;
	onChange: (value: string) => void;
	compact: boolean;
}) {
	const field = useRef<HTMLInputElement>(null);
	return (
		<div className="relative md:w-90">
			<Search
				aria-hidden="true"
				className="pointer-events-none absolute top-1/2 left-2.5 size-4.5 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				ref={field}
				type="text"
				enterKeyHint="search"
				autoComplete="off"
				placeholder="Buscar por nome"
				aria-label="Buscar por nome"
				value={value}
				onChange={(event) => onChange(event.target.value)}
				className={cn(
					"pr-11 pl-9",
					compact && "h-(--control-h-sm) text-sm md:text-sm",
				)}
			/>
			{value !== "" && (
				<Button
					type="button"
					variant="ghost"
					size={compact ? "icon-sm" : "icon"}
					aria-label="Limpar busca"
					onClick={() => {
						onChange("");
						field.current?.focus();
					}}
					className="absolute top-1/2 right-0.5 -translate-y-1/2"
				>
					<X aria-hidden="true" className="size-4.5" />
				</Button>
			)}
		</div>
	);
}

export function TeamFilters({
	search,
	onSearch,
	filter,
	onFilter,
	counts,
}: {
	search: string;
	onSearch: (search: string) => void;
	filter: RoleFilter;
	onFilter: (filter: RoleFilter) => void;
	counts: Record<RoleFilter, number>;
}) {
	const desktop = useIsDesktop();
	return (
		<div className="grid gap-(--space-3) md:flex md:items-center md:justify-between md:gap-(--space-4)">
			<TeamSearch value={search} onChange={onSearch} compact={desktop} />
			<ToggleGroup
				type="single"
				size={desktop ? "sm" : "default"}
				aria-label="Filtrar por papel"
				value={filter}
				onValueChange={(value) => {
					// a single toggle group reports "" when the pressed item is pressed again
					const next = ROLE_FILTERS.find((each) => each === value);
					if (next) onFilter(next);
				}}
				className={cn(!desktop && "w-full")}
			>
				{ROLE_FILTERS.map((each) => (
					<ToggleGroupItem
						key={each}
						value={each}
						aria-label={`${FILTER_LABELS[each]}, ${counts[each]}`}
						className={cn("gap-1.5", !desktop && "flex-1")}
					>
						{FILTER_LABELS[each]}
						<span className="text-muted-foreground tabular-nums">
							{counts[each]}
						</span>
					</ToggleGroupItem>
				))}
			</ToggleGroup>
		</div>
	);
}
