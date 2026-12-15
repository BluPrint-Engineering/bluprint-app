export function AreaGroup({
	title,
	description,
	children,
}: {
	title: string;
	description?: string;
	children: React.ReactNode;
}) {
	return (
		<div className="grid gap-(--space-2)">
			<span data-tour-anchor="" className="font-medium">
				{title}
			</span>
			{description && (
				<span className="-mt-1 text-sm text-muted-foreground">
					{description}
				</span>
			)}
			{children}
		</div>
	);
}
