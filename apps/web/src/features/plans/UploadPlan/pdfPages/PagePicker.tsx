import { Check, FileText } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { PdfFile } from "../../pdf/pdfFile";
import { type Thumbnail, useThumbnails } from "./useThumbnails";

function PageThumbnail({ thumbnail }: { thumbnail: Thumbnail }) {
	if (thumbnail === undefined) return <Skeleton className="size-full" />;
	if (thumbnail === "failed") {
		return (
			<FileText className="size-8 text-muted-foreground" aria-hidden="true" />
		);
	}
	return (
		<img
			src={thumbnail}
			alt=""
			draggable={false}
			className="size-full object-contain"
		/>
	);
}

export function PagePicker({
	pdf,
	selected,
	onSelect,
}: {
	pdf: PdfFile;
	selected: number | null;
	onSelect: (page: number) => void;
}) {
	const thumbnails = useThumbnails(pdf);
	return (
		<ul
			aria-label="Páginas do PDF"
			className="grid grid-cols-2 gap-(--space-3) md:grid-cols-4"
		>
			{pdf.titles.map((title, index) => {
				const page = index + 1;
				const chosen = page === selected;
				return (
					<li key={page}>
						<button
							type="button"
							aria-pressed={chosen}
							onClick={() => onSelect(page)}
							className={cn(
								"relative grid w-full gap-(--space-1) rounded-xl border border-border bg-card p-(--space-2) pb-(--space-3) text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
								chosen && "border-primary ring-1 ring-primary",
							)}
						>
							{/* Browsers drop a click whose pressed node is removed before release, which the thumbnail replacing its skeleton mid-press does. */}
							<span className="pointer-events-none mb-(--space-2) grid aspect-[10/7] w-full place-items-center overflow-hidden rounded-md bg-field-surface">
								<PageThumbnail thumbnail={thumbnails[index]} />
							</span>
							<span className="line-clamp-2 px-(--space-1) text-sm font-medium break-words">
								{title ?? `Página ${page}`}
							</span>
							<span className="px-(--space-1) text-sm text-muted-foreground">
								{title ? `Página ${page}` : "Sem título"}
							</span>
							{chosen && (
								<span className="absolute top-(--space-3) right-(--space-3) grid size-7 place-items-center rounded-full bg-primary text-primary-foreground">
									<Check className="size-4" aria-hidden="true" />
								</span>
							)}
						</button>
					</li>
				);
			})}
		</ul>
	);
}
