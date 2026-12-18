import type { ReactNode } from "react";
import { HelpTip } from "@/components/HelpTip";
import { TextLines } from "@/components/TextLines";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function SectionCard({
	id,
	title,
	help,
	children,
}: {
	id: string;
	title: string;
	help?: string | undefined;
	children: ReactNode;
}) {
	const heading = (
		<CardTitle
			role="heading"
			aria-level={3}
			className="text-lg font-semibold tracking-tight"
		>
			{title}
		</CardTitle>
	);
	return (
		<section id={id} aria-label={title} className="scroll-mt-6">
			<Card>
				<CardHeader>
					{help ? (
						<HelpTip section={title} title={heading}>
							{help}
						</HelpTip>
					) : (
						heading
					)}
				</CardHeader>
				<CardContent className="grid gap-(--space-4)">{children}</CardContent>
			</Card>
		</section>
	);
}

export function SectionNote({ children }: { children: ReactNode }) {
	return (
		<p className="text-sm text-pretty text-muted-foreground">
			<TextLines>{children}</TextLines>
		</p>
	);
}
