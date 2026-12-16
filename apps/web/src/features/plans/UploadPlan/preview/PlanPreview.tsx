import { CircleAlert } from "lucide-react";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { Spinner } from "@/components/ui/spinner";
import { PlanCanvas } from "../../PlanCanvas/PlanCanvas";
import { usePreviewTop } from "./usePreviewTop";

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

function ReadyPreview({
	source,
}: {
	source: Extract<PreviewSource, { kind: "ready" }>;
}) {
	const box = useRef<HTMLDivElement>(null);
	usePreviewTop(box);
	return (
		<div
			ref={box}
			className="-mx-(--page-pad) overflow-hidden bg-muted md:mx-0 md:rounded-xl"
		>
			<div
				className="mx-auto max-w-[calc(max(12rem,100dvh-var(--preview-top,0px)-var(--bottom-bar-height,0px)-var(--space-4))*var(--plan-ratio))] md:max-w-[calc(75dvh*var(--plan-ratio))]"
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
			return <ReadyPreview source={source} />;
		default: {
			const _exhaustive: never = source;
			return _exhaustive;
		}
	}
}
