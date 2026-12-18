import { CircleAlert } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { TextLines } from "@/components/TextLines";
import { Spinner } from "@/components/ui/spinner";
import { START_CROP } from "@/features/files/crop/cropCorners";
import { cn } from "@/lib/utils";
import { PlanCanvas } from "../../PlanCanvas/PlanCanvas";
import { CropBox } from "../Crop/CropBox";
import { CropButton, CropFailed, CropHint } from "../Crop/CropTools";
import type { CropView } from "../Crop/usePlanCrop";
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

const FIT_BELOW_STEPS =
	"max-w-[calc(max(12rem,100dvh-var(--preview-top,0px)-var(--bottom-bar-height,0px)-var(--space-4))*var(--plan-ratio))] md:max-w-[calc(75dvh*var(--plan-ratio))]";
const CROP_PADDING = "var(--space-16) var(--space-5)";
const FIT_CROP =
	"max-w-[calc((max(20rem,100dvh-var(--bottom-bar-height,0px)-var(--space-4))-2*var(--space-16))*var(--plan-ratio)+2*var(--space-5))] md:max-w-[calc((75dvh-2*var(--space-16))*var(--plan-ratio)+2*var(--space-5))]";

function ReadyPreview({
	source,
	crop,
}: {
	source: Extract<PreviewSource, { kind: "ready" }>;
	crop: CropView | null;
}) {
	const box = useRef<HTMLDivElement>(null);
	usePreviewTop(box);
	const area = crop?.area ?? null;
	const cropping = area !== null;
	useEffect(() => {
		if (cropping) box.current?.scrollIntoView({ block: "nearest" });
	}, [cropping]);
	return (
		<div
			ref={box}
			className={cn(
				"-mx-(--page-pad) scroll-mt-(--space-2) scroll-mb-[calc(var(--bottom-bar-height,0px)+var(--space-2))] overflow-hidden bg-muted md:mx-0 md:rounded-xl",
				cropping && "shadow-[inset_0_0_0_9999px_var(--overlay)]",
			)}
		>
			<div
				className={cn(
					"@container/plan mx-auto",
					cropping ? FIT_CROP : FIT_BELOW_STEPS,
				)}
				style={
					{ "--plan-ratio": source.width / source.height } as CSSProperties
				}
			>
				<PlanCanvas
					imageUrl={source.url}
					imageAlt={source.alt}
					markers={NO_MARKERS}
					padding={cropping ? CROP_PADDING : undefined}
					overlay={(zoom) =>
						crop &&
						area && (
							<CropBox
								area={area}
								zoom={zoom}
								image={crop.image}
								onChange={crop.onChange}
							/>
						)
					}
				>
					{crop && (
						<CropButton
							cropping={cropping}
							whole={crop.whole}
							onClick={() => crop.onChange(cropping ? null : START_CROP)}
						/>
					)}
					{crop?.failed ? <CropFailed /> : cropping && <CropHint area={box} />}
				</PlanCanvas>
			</div>
		</div>
	);
}

export function PlanPreview({
	source,
	crop = null,
}: {
	source: PreviewSource;
	crop?: CropView | null;
}) {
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
						<TextLines>
							{"Não deu para preparar esta página.\nEscolha outra."}
						</TextLines>
					</p>
				</Placeholder>
			);
		case "ready":
			return <ReadyPreview source={source} crop={crop} />;
		default: {
			const _exhaustive: never = source;
			return _exhaustive;
		}
	}
}
