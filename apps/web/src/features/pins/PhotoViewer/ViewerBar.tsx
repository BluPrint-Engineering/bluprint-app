import { Camera, Crop, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Question } from "./ViewerConfirm";

const ACTION = "h-(--control-h-lg) flex-1 flex-col gap-0.5 text-sm";

export function ViewerBar({
	busy,
	canEdit,
	canDelete,
	onRotate,
	onCrop,
	onAsk,
}: {
	busy: boolean;
	canEdit: boolean;
	canDelete: boolean;
	onRotate: () => void;
	onCrop: () => void;
	onAsk: (question: Question) => void;
}) {
	if (!canEdit && !canDelete) return null;
	return (
		<div className="flex gap-(--space-2)">
			{canEdit && (
				<>
					<Button
						type="button"
						variant="secondary"
						className={ACTION}
						disabled={busy}
						onClick={onRotate}
					>
						<RotateCw aria-hidden />
						Girar
					</Button>
					<Button
						type="button"
						variant="secondary"
						className={ACTION}
						disabled={busy}
						onClick={onCrop}
					>
						<Crop aria-hidden />
						Recortar
					</Button>
					<Button
						type="button"
						variant="secondary"
						className={ACTION}
						disabled={busy}
						onClick={() => onAsk("replace")}
					>
						<Camera aria-hidden />
						Trocar
					</Button>
				</>
			)}
			{canDelete && (
				<Button
					type="button"
					variant="secondary"
					className={ACTION}
					disabled={busy}
					onClick={() => onAsk("delete")}
				>
					<Trash2 aria-hidden />
					Apagar
				</Button>
			)}
		</div>
	);
}

export function CropBar({
	busy,
	onCancel,
	onConfirm,
}: {
	busy: boolean;
	onCancel: () => void;
	onConfirm: () => void;
}) {
	return (
		<div className="flex gap-(--space-2)">
			<Button
				type="button"
				variant="secondary"
				size="lg"
				className="flex-1"
				disabled={busy}
				onClick={onCancel}
			>
				Cancelar
			</Button>
			<Button
				type="button"
				size="lg"
				className="flex-1"
				disabled={busy}
				onClick={onConfirm}
			>
				Confirmar
			</Button>
		</div>
	);
}
