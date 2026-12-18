import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useForm } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useSessionDraft } from "@/features/auth";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { organizationUnitsQueryOptions } from "../../account/api";
import { availableUnitsOf } from "../api";
import {
	type NewProjectFormValues,
	newProjectFormSchema,
} from "./newProjectForm";
import { UnitsField } from "./UnitsField";
import { useCreateProjectSubmit } from "./useCreateProjectSubmit";

const BACK_LINK =
	"-ml-1.5 flex min-h-(--tap-min) w-fit items-center gap-0.5 rounded-md pr-(--space-2) text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:shadow-(--shadow-focus) focus-visible:outline-none";

const FLAT_CARD =
	"max-md:gap-(--space-5) max-md:rounded-none max-md:bg-transparent max-md:py-0 max-md:ring-0";

function createProjectFields(
	variables: unknown,
): { name: string; units: string } | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("name" in variables) || !("units" in variables)) return undefined;
	const { name, units } = variables;
	if (typeof name !== "string" || typeof units !== "number") return undefined;
	return { name, units: String(units) };
}

export function NewProjectPage() {
	const desktop = useIsDesktop();
	const units = useQuery(organizationUnitsQueryOptions);

	const free = units.data?.free;
	const exhausted = free === 0;

	const restored = useSessionDraft("create-project", createProjectFields);
	const {
		control,
		register,
		handleSubmit,
		setError,
		watch,
		formState: { errors },
	} = useForm<NewProjectFormValues>({
		resolver: zodResolver(newProjectFormSchema(free)),
		defaultValues: restored ?? { name: "", units: "" },
	});
	const { create, submit } = useCreateProjectSubmit(setError);
	const disabled = create.isPending || exhausted;

	return (
		<main className="mx-auto grid w-full max-w-(--content-max) flex-1 content-start gap-(--space-2) px-(--page-pad) pt-(--space-2) pb-(--space-10) md:gap-(--space-3) md:px-(--page-pad-desktop) md:pt-(--space-8) md:pb-(--space-12)">
			<Link
				to="/projects"
				activeOptions={{ exact: true }}
				className={BACK_LINK}
			>
				<ChevronLeft className="size-5" aria-hidden="true" />
				Obras
			</Link>
			<Card className={FLAT_CARD}>
				<form
					noValidate
					className="grid gap-(--space-5) md:px-(--card-spacing)"
					onSubmit={handleSubmit(submit)}
				>
					<h1 className="text-[1.75rem] leading-[1.15] font-semibold tracking-tight">
						Nova obra
					</h1>
					{exhausted && (
						<Alert variant="destructive">
							<AlertDescription>
								{units.data && units.data.reclaimable > 0
									? "Nenhuma unidade livre para uma obra nova.\nBaixe a reserva de outra obra ou fale com a BluPrint."
									: "Nenhuma unidade livre para uma obra nova.\nFale com a BluPrint."}
							</AlertDescription>
						</Alert>
					)}
					{create.isError && availableUnitsOf(create.error) === undefined && (
						<Alert variant="destructive">
							<AlertDescription>
								{
									"Não foi possível criar a obra.\nConfira sua conexão e tente de novo."
								}
							</AlertDescription>
						</Alert>
					)}
					<div className="grid gap-(--form-gap)">
						<Field data-invalid={!!errors.name}>
							<FieldLabel htmlFor="project-name">Nome da obra</FieldLabel>
							<Input
								id="project-name"
								autoComplete="off"
								autoFocus={desktop}
								enterKeyHint="next"
								placeholder="Ex.: Casa Moinhos"
								disabled={disabled}
								aria-invalid={!!errors.name}
								{...register("name", { onChange: () => create.reset() })}
							/>
							{errors.name && <FieldError errors={[errors.name]} />}
						</Field>
						<UnitsField
							control={control}
							errors={errors}
							watch={watch}
							disabled={disabled}
							exhausted={exhausted}
							loading={units.isPending}
							free={free}
							onChange={() => create.reset()}
						/>
					</div>
					<Button
						type="submit"
						size="lg"
						className="w-full"
						disabled={disabled}
					>
						{create.isPending && <Spinner aria-hidden />}
						{create.isPending ? "Criando obra…" : "Criar obra"}
					</Button>
				</form>
			</Card>
		</main>
	);
}
