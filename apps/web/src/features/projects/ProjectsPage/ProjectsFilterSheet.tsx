import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTrigger } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { projectManagersQueryOptions, projectsTotalQueryOptions } from "../api";
import {
	countActiveFilters,
	type ProjectsFilters,
	sameFilters,
	withManager,
} from "../filters";
import { FiltersSheetView } from "./FiltersSheetView";
import { ManagerSheetView } from "./manager/ManagerSheetView";

export interface ProjectsFilterSheetProps {
	filters: ProjectsFilters;
	admin: boolean;
	onApply: (filters: ProjectsFilters) => void;
	total: number | undefined;
}

export function ProjectsFilterSheet({
	filters,
	admin,
	onApply,
	total,
}: ProjectsFilterSheetProps) {
	const [open, setOpen] = useState(false);
	const [choosingManager, setChoosingManager] = useState(false);
	const [chosen, setChosen] = useState(filters);
	const titleRef = useRef<HTMLHeadingElement>(null);
	const managerFieldRef = useRef<HTMLButtonElement>(null);
	const { data: managers } = useQuery(projectManagersQueryOptions(admin));

	// the search is not the sheet's: it follows the address, so a search that lands while the sheet is open is neither reverted nor left out of the count
	const draft = { ...chosen, q: filters.q };

	const pending = !sameFilters(draft, filters);
	const preview = useQuery({
		...projectsTotalQueryOptions(draft),
		enabled: open && pending,
		placeholderData: keepPreviousData,
	});

	const activeCount = countActiveFilters(filters);

	function showManagers() {
		flushSync(() => setChoosingManager(true));
		titleRef.current?.focus();
	}

	function backToFilters() {
		flushSync(() => setChoosingManager(false));
		managerFieldRef.current?.focus();
	}

	return (
		<Drawer
			open={open}
			onOpenChange={(next) => {
				if (next) {
					setChosen(filters);
					setChoosingManager(false);
				}
				setOpen(next);
			}}
		>
			<DrawerTrigger asChild>
				<Button
					variant="outline"
					aria-label={
						activeCount > 0
							? `Filtros, ${activeCount} ${activeCount === 1 ? "ativo" : "ativos"}`
							: "Filtros"
					}
					className="gap-(--space-2) px-(--space-3)"
				>
					<SlidersHorizontal aria-hidden="true" className="size-5" />
					Filtros
					{activeCount > 0 && (
						<Badge variant="count" aria-hidden="true">
							{activeCount}
						</Badge>
					)}
				</Button>
			</DrawerTrigger>
			<DrawerContent
				// vaul writes an inline height when the keyboard closes, which would keep the filters as tall as the list
				className={cn(choosingManager ? "h-[calc(100dvh-48px)]" : "h-auto!")}
			>
				{choosingManager ? (
					<ManagerSheetView
						titleRef={titleRef}
						managers={managers}
						value={draft.manager}
						onSelect={(choice) => {
							setChosen(withManager(draft, choice));
							backToFilters();
						}}
						onBack={backToFilters}
					/>
				) : (
					<FiltersSheetView
						draft={draft}
						admin={admin}
						managers={managers}
						managerFieldRef={managerFieldRef}
						total={pending ? preview.data : total}
						onDraftChange={setChosen}
						onChooseManager={showManagers}
						onApply={() => {
							if (pending) onApply(draft);
							setOpen(false);
						}}
					/>
				)}
			</DrawerContent>
		</Drawer>
	);
}
