export function SuggestionOption({
	id,
	name,
	selected,
	onChoose,
}: {
	id: string;
	name: string;
	selected: boolean;
	onChoose: () => void;
}) {
	return (
		// biome-ignore lint/a11y/useFocusableInteractive: the combobox keeps focus on the input and reaches options by aria-activedescendant
		// biome-ignore lint/a11y/useKeyWithClickEvents: the keys are handled by the input that owns the listbox
		<div
			id={id}
			role="option"
			aria-selected={selected}
			onClick={onChoose}
			className="flex min-h-(--tap-min) cursor-pointer items-center px-(--space-3) text-base [overflow-wrap:anywhere] aria-selected:bg-accent aria-selected:font-medium"
		>
			{name}
		</div>
	);
}
