import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { SAVE_FAILED } from "./useChangeReservationForm";

const UNITS_FAILED =
	"Não foi possível carregar as unidades livres. Confira sua conexão e tente de novo.";

function Figure({
	label,
	value,
	before,
}: {
	label: string;
	value: number | undefined;
	before: number | undefined;
}) {
	return (
		<Card size="sm" className="gap-0.5 px-(--card-spacing)">
			<span className="text-sm text-muted-foreground">{label}</span>
			<span className="font-mono text-lg font-semibold tabular-nums">
				{value ?? "–"}
			</span>
			<span className="min-h-4 text-xs text-muted-foreground">
				{before !== undefined && `Antes: ${before}`}
			</span>
		</Card>
	);
}

export function ReservationForm({
	formId,
	unitsFailed,
	saveFailed,
	typed,
	saving,
	error,
	remaining,
	remainingBefore,
	freeAfter,
	freeBefore,
	onRetryUnits,
	onType,
	onTouch,
	onSubmit,
}: {
	formId: string;
	unitsFailed: boolean;
	saveFailed: boolean;
	typed: string;
	saving: boolean;
	error: string | undefined;
	remaining: number | undefined;
	remainingBefore: number | undefined;
	freeAfter: number | undefined;
	freeBefore: number | undefined;
	onRetryUnits: () => void;
	onType: (value: string) => void;
	onTouch: () => void;
	onSubmit: () => void;
}) {
	return (
		<form
			id={formId}
			noValidate
			className="grid gap-(--space-4)"
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			{unitsFailed && (
				<Alert variant="destructive">
					<AlertDescription>{UNITS_FAILED}</AlertDescription>
					<Button
						type="button"
						variant="outline"
						className="mt-(--space-2) justify-self-start"
						onClick={onRetryUnits}
					>
						Tentar de novo
					</Button>
				</Alert>
			)}
			{saveFailed && (
				<Alert variant="destructive">
					<AlertDescription>{SAVE_FAILED}</AlertDescription>
				</Alert>
			)}
			<Field data-invalid={!!error}>
				<FieldLabel htmlFor={`${formId}-units`}>Unidades reservadas</FieldLabel>
				<Input
					id={`${formId}-units`}
					inputMode="numeric"
					autoComplete="off"
					enterKeyHint="done"
					autoFocus
					value={typed}
					disabled={saving}
					aria-invalid={!!error}
					onFocus={(event) => event.currentTarget.select()}
					onChange={(event) => onType(event.target.value)}
					onBlur={onTouch}
					onKeyDown={(event) => {
						if (event.key === "Enter") onTouch();
					}}
				/>
				{error && <FieldError>{error}</FieldError>}
			</Field>
			<div
				aria-live="polite"
				className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-(--space-2)"
			>
				<Figure
					label="Restam na obra"
					value={remaining}
					before={remainingBefore}
				/>
				<Figure
					label="Livres na construtora"
					value={freeAfter}
					before={freeBefore}
				/>
			</div>
		</form>
	);
}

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
