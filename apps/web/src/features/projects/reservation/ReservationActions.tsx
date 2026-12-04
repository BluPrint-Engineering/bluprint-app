import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function ReservationActions({
	formId,
	size,
	className,
	saving,
	blocked,
	onCancel,
}: {
	formId: string;
	size: "default" | "lg";
	className?: string | undefined;
	saving: boolean;
	blocked: boolean;
	onCancel: () => void;
}) {
	return (
		<>
			<Button
				type="submit"
				form={formId}
				size={size}
				disabled={saving || blocked}
				className={className}
			>
				{saving && <Spinner aria-hidden />}
				{saving ? "Salvando…" : "Salvar"}
			</Button>
			<Button
				type="button"
				variant="outline"
				size={size}
				disabled={saving}
				className={className}
				onClick={onCancel}
			>
				Cancelar
			</Button>
		</>
	);
}
