import { useId } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export function BatchModeToggle<Mode extends string>({
	modes,
	value,
	disabled = false,
	onChange,
}: {
	modes: readonly { value: Mode; label: string }[];
	value: Mode;
	disabled?: boolean;
	onChange: (mode: Mode) => void;
}) {
	const labelId = useId();
	return (
		<>
			<span id={labelId} className="text-sm font-medium">
				Onde
			</span>
			<ToggleGroup
				type="single"
				aria-labelledby={labelId}
				value={value}
				disabled={disabled}
				onValueChange={(next) => {
					const mode = modes.find((each) => each.value === next);
					if (mode) onChange(mode.value);
				}}
				className="w-full"
			>
				{modes.map((mode) => (
					<ToggleGroupItem
						key={mode.value}
						value={mode.value}
						className="flex-1"
					>
						{mode.label}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
		</>
	);
}
