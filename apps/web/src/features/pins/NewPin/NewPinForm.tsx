import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { PinMarker } from "@/components/PinMarker";
import { useIsWide } from "@/lib/useIsDesktop";
import { cn } from "@/lib/utils";
import { startUploads } from "../api/photoUploads";
import { PHOTO_MISSING } from "../PhotoField/PhotoField";
import { InlineActions, PhoneActions } from "./NewPinActions";
import {
	blankPin,
	type NewPinSetup,
	type NewPinValues,
	newPinSchema,
	soleContractorId,
} from "./newPinValues";
import {
	CompanyField,
	DescriptionField,
	DisciplineField,
	PhotosField,
	RoomField,
	TitleField,
} from "./PinFields";
import type { RestoredPin } from "./restorePin";
import { photosOf } from "./savedVersion";
import {
	type Alerted,
	type SaveOutcome,
	type SavePinProps,
	useSavePin,
} from "./useSavePin";

export interface NewPinFormProps extends SavePinProps {
	setup: NewPinSetup;
	restored: RestoredPin | undefined;
	blocked: string | null;
	onDisciplineChange: (disciplineId: string) => void;
	className?: string;
}

function submitLabel({
	saving,
	alert,
	savedNumber,
}: {
	saving: boolean;
	alert: Alerted | null;
	savedNumber: number | undefined;
}) {
	if (saving) return "Salvando…";
	if (alert?.retry) return "Tentar de novo";
	return savedNumber ? `Atualizar pin ${savedNumber}` : "Salvar pin";
}

function useNewPinForm(props: NewPinFormProps) {
	const { setup, restored, blocked, onDisciplineChange } = props;
	const [preparing, setPreparing] = useState(false);
	const { save, cancel, saving, failure, saved } = useSavePin(props);
	const form = useForm<NewPinValues>({
		resolver: zodResolver(newPinSchema(setup)),
		defaultValues: restored?.values ?? blankPin(setup),
	});
	const { setError, setValue, getValues } = form;

	function pickDiscipline(picked: string) {
		setValue("contractorId", soleContractorId(setup.contractors, picked));
		onDisciplineChange(picked);
	}

	function show(outcome: SaveOutcome) {
		if (outcome?.kind === "photos-unavailable") {
			setValue(
				"photos",
				getValues("photos").filter(({ id }) => !outcome.photoIds.includes(id)),
				{ shouldDirty: true },
			);
			setError("photos", { message: PHOTO_MISSING }, { shouldFocus: true });
			return;
		}
		if (outcome?.kind === "saved-earlier") {
			const { pin, differences } = outcome;
			setValue("photos", photosOf(pin, getValues("photos")));
			if (!differences.discipline) return;
			setValue("disciplineId", pin.disciplineId);
			setValue("contractorId", pin.contractorId ?? "");
			onDisciplineChange(pin.disciplineId);
			return;
		}
		if (outcome?.kind !== "field") return;
		setValue(outcome.field, "");
		if (outcome.field === "disciplineId") pickDiscipline("");
		setError(
			outcome.field,
			{ message: outcome.message },
			{ shouldFocus: true },
		);
	}

	const alert: Alerted | null = blocked
		? { kind: "alert", message: blocked, retry: false }
		: (failure ??
			(saved && {
				kind: "alert",
				message: saved.notice,
				retry: false,
				notice: true,
			}));
	return {
		form,
		submit: form.handleSubmit(async (values) => show(await save(values))),
		cancel,
		pickDiscipline,
		setPreparing,
		saving,
		alert,
		label: submitLabel({ saving, alert, savedNumber: saved?.pin.number }),
		savedEarlier: saved !== null,
		locked: saving || preparing || blocked !== null,
	};
}

export function NewPinForm(props: NewPinFormProps) {
	const { projectId, setup, className } = props;
	const wide = useIsWide();
	const formId = useId();
	const headingId = useId();
	const heading = useRef<HTMLHeadingElement>(null);
	const pin = useNewPinForm(props);
	const {
		control,
		register,
		formState: { errors },
	} = pin.form;
	const disciplineId = useWatch({ control, name: "disciplineId" });

	useEffect(() => heading.current?.focus({ preventScroll: true }), []);

	const fields = { control, register, errors, setup, disabled: pin.saving };
	const keptAsSaved = { ...fields, disabled: pin.saving || pin.savedEarlier };
	const actions = {
		saving: pin.saving,
		locked: pin.locked,
		label: pin.label,
		failure: pin.alert,
		onCancel: pin.cancel,
	};
	return (
		<form
			id={formId}
			noValidate
			aria-labelledby={headingId}
			className={cn(
				"grid min-w-0 content-start gap-(--space-3) lg:grid-rows-subgrid",
				!wide && "pb-(--bottom-bar-height)",
				className,
			)}
			onSubmit={pin.submit}
		>
			<div className="flex min-h-(--tap-min) items-center gap-(--space-3)">
				<span aria-hidden="true" className="flex">
					<PinMarker color={setup.colorOf(disciplineId)} size={32} />
				</span>
				<h2
					ref={heading}
					id={headingId}
					tabIndex={-1}
					className="text-lg font-semibold tracking-tight outline-none"
				>
					Pin novo
				</h2>
			</div>
			<div className="grid content-start gap-(--space-5)">
				<PhotosField
					{...keptAsSaved}
					onBusyChange={pin.setPreparing}
					onAdd={(photos) => startUploads(projectId, photos)}
				/>
				<TitleField {...fields} />
				<DescriptionField {...fields} />
				{setup.rooms.length > 0 && <RoomField {...fields} />}
				{setup.onGeneral && (
					<DisciplineField {...keptAsSaved} onPick={pin.pickDiscipline} />
				)}
				<CompanyField {...fields} />
				{wide ? (
					<InlineActions {...actions} />
				) : (
					<PhoneActions {...actions} formId={formId} />
				)}
			</div>
		</form>
	);
}
