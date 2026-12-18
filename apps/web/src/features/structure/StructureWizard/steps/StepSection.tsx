import { HelpTip } from "@/components/HelpTip";
import { TextLines } from "@/components/TextLines";
import { cn } from "@/lib/utils";
import type { TourSection } from "../tour/tourStops";
import { SECTION_ATTRIBUTE } from "../tour/useReachedSection";

function StepHeading({
	number,
	title,
	description,
	help,
	titleId,
	helpTour,
}: {
	number: number;
	title: string;
	description?: string | undefined;
	help?: string | undefined;
	titleId?: string | undefined;
	helpTour?: string | undefined;
}) {
	const heading = (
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
	);
	return (
		<div className="grid gap-(--space-1)">
			{help ? (
				<HelpTip section={title} title={heading} tour={helpTour}>
					{help}
				</HelpTip>
			) : (
				heading
			)}
			{description && (
				<p className="text-sm text-pretty text-muted-foreground">
					<TextLines>{description}</TextLines>
				</p>
			)}
		</div>
	);
}

export function StepSection({
	number,
	title,
	description,
	help,
	desktop,
	titleId,
	section,
	children,
}: {
	number: number;
	title: string;
	description?: string | undefined;
	help?: string | undefined;
	desktop: boolean;
	titleId?: string | undefined;
	section: TourSection;
	children: React.ReactNode;
}) {
	return (
		<section
			{...{ [SECTION_ATTRIBUTE]: section }}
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
				help={help}
				titleId={titleId}
				helpTour={section === "towers" ? "help" : undefined}
			/>
			{children}
		</section>
	);
}
