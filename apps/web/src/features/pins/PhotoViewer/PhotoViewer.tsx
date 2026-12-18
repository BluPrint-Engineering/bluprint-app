import { Check, RotateCw } from "lucide-react";
import { useRef, useState } from "react";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@/components/ui/dialog";
import { START_CROP } from "@/features/files/crop/cropCorners";
import {
	type CropRect,
	cropImage,
	rotateImage,
} from "@/features/files/editImage";
import { type ReducedImage, reduceImage } from "@/features/files/reduceImage";
import { useBlobUrl } from "./useBlobUrl";
import { DELETE_FAILED, useViewerWork } from "./useViewerWork";
import { CropBar, ViewerBar } from "./ViewerBar";
import { type Question, ViewerConfirm } from "./ViewerConfirm";
import { ViewerStage } from "./ViewerStage";

export type PhotoViewerProps = {
	position: number;
	total: number;
	src: string;
	loadSource: () => Promise<Blob>;
	onEdited?: (image: ReducedImage) => Promise<void>;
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
	const [unsaved, setUnsaved] = useState<ReducedImage | null>(null);
	const unsavedUrl = useBlobUrl(unsaved?.photo);
	const input = useRef<HTMLInputElement>(null);
	const { busy, error, run, stillOpen } = useViewerWork();

	const persist = async (image: ReducedImage) => {
		setUnsaved(image);
		await onEdited?.(image);
		if (stillOpen()) setUnsaved(null);
	};
	const edit = (make: () => Promise<ReducedImage>) =>
		run(async () => persist(await make()));
	const source = () =>
		unsaved ? Promise.resolve(unsaved.photo) : loadSource();

	async function confirmCrop() {
		await edit(async () => cropImage(await source(), crop));
		if (stillOpen()) setCropping(false);
	}

	const leave = () => (unsaved ? setAsking("leave") : onDone());

	function answer(question: Question) {
		setAsking(null);
		if (question === "leave") onDone();
		else if (question === "replace") input.current?.click();
		else if (onDelete) void run(onDelete, DELETE_FAILED);
	}

	return (
		<Dialog open onOpenChange={(open) => !open && !busy && leave()}>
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
						onClick={leave}
					>
						<Check aria-hidden />
						Concluir
					</Button>
				</div>
				<DialogDescription className="sr-only">
					Gire, recorte, troque ou apague a foto. Toque em Concluir para sair.
				</DialogDescription>
				<ViewerStage
					src={unsavedUrl ?? src}
					cropping={cropping}
					crop={crop}
					busy={busy}
					onCrop={setCrop}
				/>
				<div className="grid gap-(--space-3)">
					{error && (
						<p role="alert" className="text-sm text-destructive">
							<TextLines>{error}</TextLines>
						</p>
					)}
					{unsaved && !busy && (
						<Button
							type="button"
							size="lg"
							onClick={() => void run(() => persist(unsaved))}
						>
							<RotateCw aria-hidden />
							Tentar de novo
						</Button>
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
								void edit(async () => rotateImage(await source()))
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
