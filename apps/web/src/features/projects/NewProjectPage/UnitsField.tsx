import {
	type Control,
	Controller,
	type FieldErrors,
	type UseFormWatch,
} from "react-hook-form";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { plural } from "../components/plural";
import { type NewProjectFormValues, validUnits } from "./newProjectForm";

function livres(count: number) {
	return `${count} ${plural(count, "livre", "livres")} na construtora.`;
}

function HelpLine({
	loading,
	free,
	typed,
}: {
	loading: boolean;
	free: number | undefined;
	typed: string;
}) {
	if (loading) {
		return <Skeleton aria-hidden className="h-3.5 w-4/5 md:w-75" />;
	}
	if (free === undefined) return null;
	if (!validUnits(typed, free)) {
		return (
			<FieldDescription>
				{livres(free)} Dá para ajustar depois.
			</FieldDescription>
		);
	}
	const left = free - Number(typed);
	return (
		<FieldDescription>
			{livres(free)} Depois de criar,{" "}
			{plural(left, `sobra ${left}`, `sobram ${left}`)}.
		</FieldDescription>
	);
}

export function UnitsField({
	control,
	errors,
	watch,
	disabled,
	exhausted,
	loading,
	free,
	onChange,
}: {
	control: Control<NewProjectFormValues>;
	errors: FieldErrors<NewProjectFormValues>;
	watch: UseFormWatch<NewProjectFormValues>;
	disabled: boolean;
	exhausted: boolean;
	loading: boolean;
	free: number | undefined;
	onChange: () => void;
}) {
	return (
		<Field data-invalid={!!errors.units}>
			<FieldLabel htmlFor="project-units">Unidades reservadas</FieldLabel>
			<Controller
				control={control}
				name="units"
				render={({ field }) => (
					<Input
						id="project-units"
						inputMode="numeric"
						autoComplete="off"
						enterKeyHint="done"
						disabled={disabled}
						aria-invalid={!!errors.units}
						name={field.name}
						ref={field.ref}
						onBlur={field.onBlur}
						value={field.value}
						onChange={(event) => {
							onChange();
							field.onChange(event.target.value.replace(/\D/g, ""));
						}}
					/>
				)}
			/>
			{errors.units ? (
				<FieldError errors={[errors.units]} />
			) : (
				!exhausted && (
					<HelpLine loading={loading} free={free} typed={watch("units")} />
				)
			)}
		</Field>
	);
}
