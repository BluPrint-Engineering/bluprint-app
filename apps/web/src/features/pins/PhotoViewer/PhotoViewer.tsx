import { Check } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import {
	type CropRect,
	cropImage,
	rotateImage,
} from "@/features/files/editImage";
import { type ReducedImage, reduceImage } from "@/features/files/reduceImage";
import { CropFrame } from "./CropFrame";
import { START_CROP } from "./cropRect";
import { useViewerWork } from "./useViewerWork";
import { CropBar, ViewerBar } from "./ViewerBar";
import { type Question, ViewerConfirm } from "./ViewerConfirm";

export type PhotoViewerProps = {
	position: number;
	total: number;
	src: string;
	/** The current photo's pixels, to turn or crop. */
	loadSource: () => Promise<Blob>;
	/** Persists a turned, cropped or swapped photo; without it the viewer only shows. */
	onEdited?: (image: ReducedImage) => Promise<void>;
	/** Persists the removal; the viewer only offers Apagar when this is set. */
	onDelete?: () => Promise<void>;
	onDone: () => void;
};

export function PhotoViewer({
	position,
	total,
	src,
	loadSource,
	onEdited,
	onDelete,
	onDone,
}: PhotoViewerProps) {
	const [cropping, setCropping] = useState(false);
	const [crop, setCrop] = useState<CropRect>(START_CROP);
	const [asking, setAsking] = useState<Question | null>(null);
	const input = useRef<HTMLInputElement>(null);
	const { busy, error, run, stillOpen } = useViewerWork();

	const edit = (make: () => Promise<ReducedImage>) =>
		run(async () => void (await onEdited?.(await make())));

	async function confirmCrop() {
		const saved = await edit(async () => cropImage(await loadSource(), crop));
		if (saved && stillOpen()) setCropping(false);
	}

	function answer(question: Question) {
		setAsking(null);
		if (question === "replace") input.current?.click();
		else if (onDelete) void run(onDelete);
	}

	return (
		<Dialog open onOpenChange={(open) => !open && !busy && onDone()}>
			<DialogContent className="max-md:top-0 max-md:left-0 max-md:h-dvh max-md:max-h-none max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none max-md:p-(--space-4) md:max-w-2xl grid-rows-[auto_1fr_auto]">
				<div className="flex items-center justify-between gap-(--space-3)">
					<DialogTitle>
						Foto {position} de {total}
					</DialogTitle>
					<Button
						type="button"
						variant="secondary"
						size="lg"
						disabled={busy}
						onClick={onDone}
					>
						<Check aria-hidden />
						Concluir
					</Button>
				</div>
				<DialogDescription className="sr-only">
					Gire, recorte, troque ou apague a foto. Toque em Concluir para sair.
				</DialogDescription>
				<div className="flex min-h-0 items-center justify-center">
					<div className="relative w-fit">
						<img
							src={src}
							alt="Imagem ampliada"
							className="block max-h-[60dvh] max-w-full object-contain"
						/>
						{cropping && <CropFrame rect={crop} onChange={setCrop} />}
						{busy && (
							<div
								role="status"
								aria-label="Salvando a foto"
								className="absolute inset-0 flex items-center justify-center bg-overlay"
							>
								<Spinner />
							</div>
						)}
					</div>
				</div>
				<div className="grid gap-(--space-3)">
					{error && (
						<p role="alert" className="text-sm text-destructive">
							{error}
						</p>
					)}
					{cropping ? (
						<CropBar
							busy={busy}
							onCancel={() => setCropping(false)}
							onConfirm={() => void confirmCrop()}
						/>
					) : (
						<ViewerBar
							busy={busy}
							canEdit={onEdited !== undefined}
							canDelete={onDelete !== undefined}
							onRotate={() =>
								void edit(async () => rotateImage(await loadSource()))
							}
							onCrop={() => {
								setCrop(START_CROP);
								setCropping(true);
							}}
							onAsk={setAsking}
						/>
					)}
				</div>
				<input
					ref={input}
					type="file"
					accept="image/*"
					hidden
					data-testid="replace-input"
					onChange={(e) => {
						const file = e.target.files?.[0];
						e.target.value = "";
						if (file) void edit(() => reduceImage(file));
					}}
				/>
				<ViewerConfirm
					question={asking}
					onCancel={() => setAsking(null)}
					onConfirm={answer}
				/>
			</DialogContent>
		</Dialog>
	);
}
