import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { LocationTab } from "./origin";

export function LocationTabs({
	tab,
	onChange,
}: {
	tab: LocationTab;
	onChange: (tab: LocationTab) => void;
}) {
	return (
		<ToggleGroup
			type="single"
			aria-label="Vista do local"
			value={tab}
			onValueChange={(next) => {
				if (next === "plan" || next === "local") onChange(next);
			}}
			className="w-full md:w-fit"
		>
			<ToggleGroupItem value="plan" className="flex-1 px-4">
				Planta
			</ToggleGroupItem>
			<ToggleGroupItem value="local" className="flex-1 px-4">
				Local
			</ToggleGroupItem>
		</ToggleGroup>
	);
}
