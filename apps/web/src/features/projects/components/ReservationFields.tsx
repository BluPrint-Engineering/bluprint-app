import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { isReservationRefusal } from "../api";
import { freeAfter, remainingIn } from "./reservationForm";
import {
	SAVE_FAILED,
	type useChangeReservationForm,
} from "./useChangeReservationForm";

const UNITS_FAILED =
	"Não foi possível carregar as unidades livres. Confira sua conexão e tente de novo.";

type Form = ReturnType<typeof useChangeReservationForm>;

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
	form,
}: {
	formId: string;
	form: Form;
}) {
	const { units, change, figures, wanted, error, changed, saving } = form;
	return (
		<form
			id={formId}
			noValidate
			className="grid gap-(--space-4)"
			onSubmit={(event) => {
				event.preventDefault();
				form.submit();
			}}
		>
			{form.unitsFailed && (
				<Alert variant="destructive">
					<AlertDescription>{UNITS_FAILED}</AlertDescription>
					<Button
						type="button"
						variant="outline"
						className="mt-(--space-2) justify-self-start"
						onClick={() => units.refetch()}
					>
						Tentar de novo
					</Button>
				</Alert>
			)}
			{change.isError && !isReservationRefusal(change.error) && (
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
					value={form.typed}
					disabled={saving}
					aria-invalid={!!error}
					onFocus={(event) => event.currentTarget.select()}
					onChange={(event) => form.type(event.target.value)}
					onBlur={() => form.setTouched(true)}
					onKeyDown={(event) => {
						if (event.key === "Enter") form.setTouched(true);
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
					value={remainingIn(figures, wanted)}
					before={changed ? form.reserved - form.used : undefined}
				/>
				<Figure
					label="Livres na construtora"
					value={freeAfter(figures, wanted)}
					before={changed ? form.free : undefined}
				/>
			</div>
		</form>
	);
}

export function ReservationActions({
	formId,
	form,
	size,
	className,
}: {
	formId: string;
	form: Form;
	size: "default" | "lg";
	className?: string | undefined;
}) {
	const { saving } = form;
	return (
		<>
			<Button
				type="submit"
				form={formId}
				size={size}
				disabled={saving || form.blocked}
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
				onClick={() => form.handleOpenChange(false)}
			>
				Cancelar
			</Button>
		</>
	);
}
