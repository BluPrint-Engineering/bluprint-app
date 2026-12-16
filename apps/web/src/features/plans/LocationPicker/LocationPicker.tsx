import type { Structure } from "@bluprint/shared";
import { Check } from "lucide-react";
import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { fixedOriginName, originTower } from "./selection";
import { TowerPicker } from "./TowerPicker";

export interface PickedLocations {
	ids: string[];
	count: number;
}

export function LocationPicker({
	structure,
	origin,
	selected,
	onChange,
}: {
	structure: Structure;
	origin: string;
	selected: readonly string[];
	onChange: (picked: PickedLocations) => void;
}) {
	const { towers } = structure;
	const [towerId, setTowerId] = useState(
		() => (originTower(towers, origin) ?? towers[0])?.id,
	);
	const tower = towers.find((candidate) => candidate.id === towerId);
	const marked = new Set(selected);
	const fixed = fixedOriginName(towers, structure.commonAreas, origin);

	const change = (next: Set<string>) => {
		const ids = [...next];
		onChange({ ids, count: ids.length });
	};

	return (
		<div className="grid min-w-0 gap-(--space-3)">
			{fixed !== undefined && (
				<p className="flex min-h-(--tap-min) items-center gap-(--space-2) rounded-md bg-muted px-(--space-3) text-sm font-medium">
					<Check className="size-4 shrink-0" aria-hidden="true" />
					<span className="min-w-0 break-words">{fixed}</span>
				</p>
			)}
			{towers.length > 1 && (
				<ToggleGroup
					type="single"
					value={towerId ?? ""}
					aria-label="Torre"
					onValueChange={(value) => value && setTowerId(value)}
					className="max-w-full overflow-x-auto"
				>
					{towers.map((candidate) => (
						<ToggleGroupItem key={candidate.id} value={candidate.id}>
							{candidate.name}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			)}
			{tower && (
				<TowerPicker tower={tower} selected={marked} onChange={change} />
			)}
		</div>
	);
}
