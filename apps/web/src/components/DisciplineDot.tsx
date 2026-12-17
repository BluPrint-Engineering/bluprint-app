export function DisciplineDot({ color }: { color: string | null }) {
	return (
		<span
			aria-hidden="true"
			className="size-2.5 shrink-0 rounded-full bg-muted-foreground"
			style={color ? { backgroundColor: color } : undefined}
		/>
	);
}
