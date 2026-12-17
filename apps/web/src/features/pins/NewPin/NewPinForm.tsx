import { zodResolver } from "@hookform/resolvers/zod";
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
	onDisciplineChange: (disciplineId: string) => void;
	onCancel: () => void;
	onSaved: () => void;
	className?: string;
}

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
}: Pick<
	NewPinFormProps,
	"projectId" | "draft" | "setup" | "restored" | "onSaved"
>) {
	const create = useCreatePinMutation(projectId);
	const uploadIdsOf = useUploadIds(restored);
	const [failure, setFailure] = useState<Extract<
		SaveFailure,
		{ kind: "alert" }
	> | null>(null);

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

	return { save, saving: create.isPending, failure };
}

export function NewPinForm(props: NewPinFormProps) {
	const { setup, restored, onDisciplineChange, onCancel, className } = props;
	const wide = useIsWide();
	const headingId = useId();
	const heading = useRef<HTMLHeadingElement>(null);
	const { save, saving, failure } = useSavePin(props);
	const {
		control,
		register,
		handleSubmit,
		setError,
		setValue,
		formState: { errors },
	} = useForm<NewPinValues>({
		resolver: zodResolver(newPinSchema(setup)),
		defaultValues: restored?.values ?? blankPin(setup),
	});
	const disciplineId = useWatch({ control, name: "disciplineId" });

	useEffect(() => heading.current?.focus({ preventScroll: true }), []);

	const fields = { control, register, errors, setup, disabled: saving };
	const actions = { saving, failure, onCancel };
	return (
		<form
			noValidate
			aria-labelledby={headingId}
			className={cn(
				"grid min-w-0 content-start gap-(--space-3) lg:grid-rows-subgrid",
				!wide && "pb-(--bottom-bar-height)",
				className,
			)}
			onSubmit={handleSubmit(async (values) => {
				const found = await save(values);
				if (found?.kind === "field") {
					setError(
						found.field,
						{ message: found.message },
						{ shouldFocus: true },
					);
				}
			})}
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
				<PhotosField {...fields} />
				<TitleField {...fields} />
				<DescriptionField {...fields} />
				{setup.rooms.length > 0 && <RoomField {...fields} />}
				{setup.onGeneral && (
					<DisciplineField
						{...fields}
						onPick={(picked) => {
							setValue(
								"contractorId",
								soleContractorId(setup.contractors, picked),
							);
							onDisciplineChange(picked);
						}}
					/>
				)}
				<CompanyField {...fields} />
				{wide ? <InlineActions {...actions} /> : <PhoneActions {...actions} />}
			</div>
		</form>
	);
}
