import { cn } from "@/lib/utils";

function StepHeading({
	number,
	title,
	description,
	titleId,
}: {
	number: number;
	title: string;
	description?: string | undefined;
	titleId?: string | undefined;
}) {
	return (
		<div className="grid gap-(--space-1)">
			<div className="flex items-center gap-(--space-2)">
				<span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
					{number}
				</span>
				<h2
					id={titleId}
					tabIndex={titleId ? -1 : undefined}
					className="text-lg font-semibold tracking-tight outline-none"
				>
					{title}
				</h2>
			</div>
			{description && (
				<p className="text-sm text-pretty text-muted-foreground">
					{description}
				</p>
			)}
		</div>
	);
}

export function StepSection({
	number,
	title,
	description,
	desktop,
	titleId,
	children,
}: {
	number: number;
	title: string;
	description?: string | undefined;
	desktop: boolean;
	titleId?: string | undefined;
	children: React.ReactNode;
}) {
	return (
		<section
			aria-label={title}
			className={cn(
				"scroll-mt-6 grid gap-(--space-4)",
				desktop && "rounded-xl bg-card p-(--space-6) shadow-(--ring-hairline)",
			)}
		>
			<StepHeading
				number={number}
				title={title}
				description={description}
				titleId={titleId}
			/>
			{children}
		</section>
	);
}
