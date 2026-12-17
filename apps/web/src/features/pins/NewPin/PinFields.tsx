import { PIN_TITLE_MAX_LENGTH } from "@bluprint/shared";
import type { ReactNode } from "react";
import {
	type Control,
	Controller,
	type FieldErrors,
	type UseFormRegister,
	useWatch,
} from "react-hook-form";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PhotoField, type PinPhoto } from "../PhotoField/PhotoField";
import {
	contractorsServing,
	type NewPinSetup,
	type NewPinValues,
} from "./newPinValues";

const SELECT =
	"h-(--control-h) w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30";

const COUNT = "text-sm font-normal text-muted-foreground tabular-nums";

export interface PinFieldProps {
	control: Control<NewPinValues>;
	register: UseFormRegister<NewPinValues>;
	errors: FieldErrors<NewPinValues>;
	setup: NewPinSetup;
	disabled: boolean;
}

function Head({
	htmlFor,
	children,
	optional = false,
	aside,
}: {
	htmlFor: string;
	children: ReactNode;
	optional?: boolean;
	aside?: ReactNode;
}) {
	return (
		<div className="flex items-baseline justify-between gap-(--space-2)">
			<FieldLabel htmlFor={htmlFor}>
				{children}
				{optional && " "}
				{optional && (
					<span className="font-normal text-muted-foreground">(opcional)</span>
				)}
			</FieldLabel>
			{aside}
		</div>
	);
}

export function PhotosField({
	control,
	errors,
	disabled,
	onBusyChange,
	onAdd,
}: PinFieldProps & {
	onBusyChange: (busy: boolean) => void;
	onAdd: (photos: PinPhoto[]) => void;
}) {
	return (
		<Controller
			control={control}
			name="photos"
			render={({ field }) => (
				<Field data-invalid={!!errors.photos} ref={field.ref} tabIndex={-1}>
					<PhotoField
						value={field.value}
						onChange={field.onChange}
						disabled={disabled}
						onBusyChange={onBusyChange}
						onAdd={onAdd}
					/>
					<FieldError errors={[errors.photos]} />
				</Field>
			)}
		/>
	);
}

export function TitleField({
	control,
	register,
	errors,
	disabled,
}: PinFieldProps) {
	const title = useWatch({ control, name: "title" });
	return (
		<Field data-invalid={!!errors.title}>
			<Head
				htmlFor="pin-title"
				aside={
					<span className={COUNT}>
						{title.length} de {PIN_TITLE_MAX_LENGTH}
					</span>
				}
			>
				Título
			</Head>
			<Input
				id="pin-title"
				autoComplete="off"
				enterKeyHint="next"
				maxLength={PIN_TITLE_MAX_LENGTH}
				placeholder="O que está errado?"
				disabled={disabled}
				aria-invalid={!!errors.title}
				{...register("title")}
			/>
			<FieldError errors={[errors.title]} />
		</Field>
	);
}

export function DescriptionField({ register, disabled }: PinFieldProps) {
	return (
		<Field>
			<Head htmlFor="pin-description" optional>
				Descrição
			</Head>
			<Textarea
				id="pin-description"
				placeholder="Detalhes do problema"
				disabled={disabled}
				{...register("description")}
			/>
		</Field>
	);
}

export function RoomField({
	register,
	errors,
	setup,
	disabled,
}: PinFieldProps) {
	return (
		<Field data-invalid={!!errors.roomId}>
			<Head htmlFor="pin-room">Cômodo</Head>
			<select
				id="pin-room"
				className={SELECT}
				disabled={disabled}
				aria-invalid={!!errors.roomId}
				{...register("roomId")}
			>
				<option value="">Escolha o cômodo</option>
				{setup.rooms.map(({ id, name }) => (
					<option key={id} value={id}>
						{name}
					</option>
				))}
			</select>
			<FieldError errors={[errors.roomId]} />
		</Field>
	);
}

export function DisciplineField({
	control,
	errors,
	setup,
	disabled,
	onPick,
}: PinFieldProps & { onPick: (disciplineId: string) => void }) {
	return (
		<Field data-invalid={!!errors.disciplineId}>
			<span id="pin-discipline" className="text-sm font-medium leading-snug">
				Disciplina
			</span>
			<Controller
				control={control}
				name="disciplineId"
				render={({ field }) => (
					<ToggleGroup
						ref={field.ref}
						type="single"
						aria-labelledby="pin-discipline"
						value={field.value}
						disabled={disabled}
						className="flex w-full flex-wrap"
						onValueChange={(next) => {
							if (!next) return;
							field.onChange(next);
							onPick(next);
						}}
					>
						{setup.disciplines.map(({ id, name }) => (
							<ToggleGroupItem key={id} value={id} className="flex-1">
								<span
									aria-hidden="true"
									className="size-2.5 shrink-0 rounded-full"
									style={{ background: setup.colorOf(id) }}
								/>
								{name}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
				)}
			/>
			<FieldError errors={[errors.disciplineId]} />
		</Field>
	);
}

export function CompanyField({
	control,
	errors,
	setup,
	disabled,
}: PinFieldProps) {
	const disciplineId = useWatch({ control, name: "disciplineId" });
	const serving = contractorsServing(setup.contractors, disciplineId);
	return (
		<Field data-invalid={!!errors.contractorId}>
			<Head htmlFor="pin-company" optional>
				Empresa
			</Head>
			<Controller
				control={control}
				name="contractorId"
				render={({ field }) => (
					<select
						{...field}
						id="pin-company"
						className={SELECT}
						disabled={disabled}
						aria-invalid={!!errors.contractorId}
					>
						<option value="">Sem empresa</option>
						{serving.map(({ id, name }) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
				)}
			/>
			<FieldError errors={[errors.contractorId]} />
		</Field>
	);
}
