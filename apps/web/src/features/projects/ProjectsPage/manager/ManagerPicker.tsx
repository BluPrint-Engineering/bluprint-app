import type { ProjectManager } from "@bluprint/shared";
import { useRef, useState } from "react";
import {
	Command,
	CommandEmpty,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { matchesSearch } from "@/utils/matchesSearch";
import { ALL_MANAGERS } from "../../filters";

interface ManagerPickerProps {
	managers: ProjectManager[] | undefined;
	value: string | undefined;
	onSelect: (choice: string) => void;
	size: "sm" | "md";
}

export function ManagerPicker({
	managers,
	value,
	onSelect,
	size,
}: ManagerPickerProps) {
	const [search, setSearch] = useState("");
	const listRef = useRef<HTMLDivElement>(null);
	const term = search.trim();
	const chosen = value ?? ALL_MANAGERS;
	const matching = managers?.filter(({ name }) => matchesSearch(name, term));

	return (
		<Command
			label="Buscar gerente"
			shouldFilter={false}
			// cmdk highlights this item and scrolls it into view when the list mounts
			defaultValue={chosen}
			className={cn(size === "md" && "flex-1")}
		>
			<CommandInput
				placeholder="Buscar gerente"
				enterKeyHint="search"
				onValueChange={(next) => {
					setSearch(next);
					// cmdk 1.1.1 scrolls to the previously highlighted item on a new search, hiding the first matches
					requestAnimationFrame(() => {
						if (listRef.current) listRef.current.scrollTop = 0;
					});
				}}
				wrapperClassName={
					size === "md"
						? "mx-(--page-pad) my-(--space-2) h-(--control-h) rounded-lg border border-input focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
						: "h-(--control-h) border-b focus-within:border-ring"
				}
				className={cn(size === "sm" && "text-sm")}
			/>
			<CommandList
				ref={listRef}
				label="Gerentes"
				className={
					size === "md"
						? "min-h-0 flex-1 px-[calc(var(--page-pad)-var(--space-3))] pb-(--space-3)"
						: "max-h-[calc(7*var(--tap-min)+var(--space-2))] scroll-py-1 p-1 text-sm"
				}
			>
				{managers && (
					<CommandEmpty>Nenhum gerente encontrado para “{term}”.</CommandEmpty>
				)}
				{term === "" && (
					<CommandItem
						value={ALL_MANAGERS}
						checked={chosen === ALL_MANAGERS}
						onSelect={onSelect}
					>
						Todos os gerentes
					</CommandItem>
				)}
				{matching?.map(({ id, name }) => (
					<CommandItem
						key={id}
						value={id}
						checked={chosen === id}
						onSelect={onSelect}
					>
						{name}
					</CommandItem>
				))}
			</CommandList>
		</Command>
	);
}
