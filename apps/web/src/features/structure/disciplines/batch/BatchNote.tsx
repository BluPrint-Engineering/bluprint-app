export function BatchNote({ children }: { children: string }) {
	return (
		<p className="text-sm text-pretty text-muted-foreground">{children}</p>
	);
}
