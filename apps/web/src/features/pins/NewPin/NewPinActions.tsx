import { useRef } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useBottomBarHeight } from "@/lib/useBottomBarHeight";
import { useVisualViewportBox } from "@/lib/useVisualViewportBox";
import type { SaveFailure } from "./saveFailure";

type Alerted = Extract<SaveFailure, { kind: "alert" }>;

interface ActionsProps {
	saving: boolean;
	locked: boolean;
	failure: Alerted | null;
	onCancel: () => void;
}

function Buttons({
	saving,
	locked,
	failure,
	onCancel,
	size,
}: ActionsProps & { size: "default" | "lg" }) {
	return (
		<div className="flex gap-(--space-2)">
			<Button
				type="button"
				variant="outline"
				size={size}
				className="flex-1"
				disabled={saving}
				onClick={onCancel}
			>
				Cancelar
			</Button>
			<Button type="submit" size={size} className="flex-2" disabled={locked}>
				{saving && <Spinner aria-hidden />}
				{saving
					? "Salvando…"
					: failure?.retry
						? "Tentar de novo"
						: "Salvar pin"}
			</Button>
		</div>
	);
}

function FailureAlert({ failure }: { failure: Alerted | null }) {
	if (!failure) return null;
	return (
		<Alert variant="destructive">
			<AlertDescription>{failure.message}</AlertDescription>
		</Alert>
	);
}

export function InlineActions(props: ActionsProps) {
	return (
		<div className="grid gap-(--space-3)">
			<FailureAlert failure={props.failure} />
			<Buttons {...props} size="default" />
		</div>
	);
}

export function PhoneActions({
	formId,
	...props
}: ActionsProps & { formId: string }) {
	const bar = useRef<HTMLDivElement>(null);
	useBottomBarHeight(bar);
	const keyboard = useVisualViewportBox(formId);
	return (
		<div
			ref={bar}
			style={keyboard && { bottom: keyboard.bottom }}
			className="fixed inset-x-0 bottom-0 z-20 grid gap-(--space-3) border-t bg-background px-(--page-pad) pt-(--space-3) pb-[calc(var(--space-3)+env(safe-area-inset-bottom))]"
		>
			<FailureAlert failure={props.failure} />
			<Buttons {...props} size="lg" />
		</div>
	);
}
