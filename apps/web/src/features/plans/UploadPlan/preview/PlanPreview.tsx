import { CircleAlert } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";
import { PlanCanvas } from "../../PlanCanvas/PlanCanvas";

export type PreviewSource =
	| { kind: "none" }
	| { kind: "rendering" }
	| { kind: "failed" }
	| { kind: "ready"; url: string; width: number; height: number; alt: string };

const NO_MARKERS = [] as const;

function Placeholder({ children }: { children: ReactNode }) {
	return (
		<div className="-mx-(--page-pad) grid aspect-[10/7] place-items-center bg-muted px-(--page-pad) text-center text-sm text-muted-foreground md:mx-0 md:rounded-xl">
			{children}
		</div>
	);
}

export function PlanPreview({ source }: { source: PreviewSource }) {
	switch (source.kind) {
		case "none":
			return <Placeholder>Escolha a página.</Placeholder>;
		case "rendering":
			return (
				<Placeholder>
					<p role="status" className="flex items-center gap-(--space-2)">
						<Spinner aria-hidden="true" role="presentation" />
						Preparando a prévia
					</p>
				</Placeholder>
			);
		case "failed":
			return (
				<Placeholder>
					<p
						role="alert"
						className="flex items-start gap-(--space-2) text-destructive"
					>
						<CircleAlert
							className="mt-0.5 size-4 shrink-0"
							aria-hidden="true"
						/>
						Não deu para preparar esta página. Escolha outra.
					</p>
				</Placeholder>
			);
		case "ready":
			return (
				<div className="-mx-(--page-pad) overflow-hidden bg-muted md:mx-0 md:rounded-xl">
					<div
						className="mx-auto md:max-w-[calc(75dvh*var(--plan-ratio))]"
						style={
							{ "--plan-ratio": source.width / source.height } as CSSProperties
						}
					>
						<PlanCanvas
							imageUrl={source.url}
							imageAlt={source.alt}
							markers={NO_MARKERS}
						/>
					</div>
				</div>
			);
		default: {
			const _exhaustive: never = source;
			return _exhaustive;
		}
	}
}
