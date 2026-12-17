import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { PinMarker } from "@/components/PinMarker";
import { useIsWide } from "@/lib/useIsDesktop";
import { cn } from "@/lib/utils";
import { uuidV7 } from "@/lib/uuidV7";
import { useCreatePinMutation } from "../api/createPin";
import { InlineActions, PhoneActions } from "./NewPinActions";
import {
	blankPin,
	type NewPinSetup,
	type NewPinValues,
	newPinSchema,
	type PinDraft,
	soleContractorId,
	toSubmission,
	type UploadIds,
} from "./newPinValues";
import {
	CompanyField,
	DescriptionField,
	DisciplineField,
	PhotosField,
	RoomField,
	TitleField,
} from "./PinFields";
import { keepPhotos, type RestoredPin } from "./restorePin";
import { type SaveFailure, saveFailureOf } from "./saveFailure";

export interface NewPinFormProps {
	projectId: string;
	draft: PinDraft;
	setup: NewPinSetup;
	restored: RestoredPin | undefined;
	blocked: string | null;
	onDisciplineChange: (disciplineId: string) => void;
	onCancel: () => void;
	onSaved: () => void;
	className?: string;
}

type Alerted = Extract<SaveFailure, { kind: "alert" }>;

function useUploadIds(restored: RestoredPin | undefined) {
	const ids = useRef(restored?.uploadIds ?? new Map<string, UploadIds>());
	return (photoId: string): UploadIds => {
		const known = ids.current.get(photoId);
		if (known) return known;
		const created = { fileId: uuidV7(), thumbnailId: uuidV7() };
		ids.current.set(photoId, created);
		return created;
	};
}

function useSavePin({
	projectId,
	draft,
	setup,
	restored,
	onSaved,
	onCancel,
}: NewPinFormProps) {
	const queryClient = useQueryClient();
	const create = useCreatePinMutation(projectId);
	const uploadIdsOf = useUploadIds(restored);
	const [failure, setFailure] = useState<Alerted | null>(null);

	async function save(values: NewPinValues): Promise<SaveFailure | null> {
		setFailure(null);
		keepPhotos(values.photos);
		try {
			const pin = await create.mutateAsync(
				toSubmission({ values, draft, setup, uploadIdsOf }),
			);
			toast.success(`Pin ${pin.number} salvo.`);
			onSaved();
			return null;
		} catch (error) {
			const found = saveFailureOf(error, {
				onGeneral: setup.onGeneral,
				online: navigator.onLine,
			});
			if (found.kind === "alert") setFailure(found);
			return found;
		}
	}

	function cancel() {
		if (failure?.stalePlan) {
			void queryClient.invalidateQueries({ queryKey: ["plans", projectId] });
		}
		onCancel();
	}

	return { save, cancel, saving: create.isPending, failure };
}

function useNewPinForm(props: NewPinFormProps) {
	const { setup, restored, blocked, onDisciplineChange } = props;
	const [preparing, setPreparing] = useState(false);
	const { save, cancel, saving, failure } = useSavePin(props);
	const form = useForm<NewPinValues>({
		resolver: zodResolver(newPinSchema(setup)),
		defaultValues: restored?.values ?? blankPin(setup),
	});
	const { setError, setValue } = form;

	function pickDiscipline(picked: string) {
		setValue("contractorId", soleContractorId(setup.contractors, picked));
		onDisciplineChange(picked);
	}

	const submit = form.handleSubmit(async (values) => {
		const found = await save(values);
		if (found?.kind !== "field") return;
		setValue(found.field, "");
		if (found.field === "disciplineId") pickDiscipline("");
		setError(found.field, { message: found.message }, { shouldFocus: true });
	});

	const alert: Alerted | null = blocked
		? { kind: "alert", message: blocked, retry: false }
		: failure;
	return {
		form,
		submit,
		cancel,
		pickDiscipline,
		setPreparing,
		saving,
		alert,
		locked: saving || preparing || blocked !== null,
	};
}

export function NewPinForm(props: NewPinFormProps) {
	const { setup, className } = props;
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
	const actions = {
		saving: pin.saving,
		locked: pin.locked,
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
				<PhotosField {...fields} onBusyChange={pin.setPreparing} />
				<TitleField {...fields} />
				<DescriptionField {...fields} />
				{setup.rooms.length > 0 && <RoomField {...fields} />}
				{setup.onGeneral && (
					<DisciplineField {...fields} onPick={pin.pickDiscipline} />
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
