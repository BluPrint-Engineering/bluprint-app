import {
	type Contractor,
	PIN_TITLE_MAX_LENGTH,
	type Pin,
	type Room,
} from "@bluprint/shared";
import { useId, useState } from "react";
import { toast } from "sonner";
import { useSessionDraft } from "@/features/auth";
import {
	acceptPinEdit,
	type PinEditFields,
	pinWriteError,
	titleError,
	useUpdatePinMutation,
} from "../api/updatePin";
import type { PinNames } from "./PinDetail";
import { PinEditForm } from "./PinEditForm";

export function PinEdit({
	projectId,
	planId,
	pin,
	names,
	rooms,
	contractors,
	onDone,
	onGone,
}: {
	projectId: string;
	planId: string;
	pin: Pin;
	names: PinNames;
	rooms: readonly Room[];
	contractors: readonly Contractor[];
	onDone: () => void;
	onGone: () => void;
}) {
	const formId = useId();
	const save = useUpdatePinMutation(projectId, planId);
	const restored = useSessionDraft("update-pin", (variables) => {
		const fields = acceptPinEdit(variables);
		if (!fields || fields.pinId !== pin.id) return undefined;
		return fields;
	});
	const fields = useEditFields(pin, restored);
	const choices = contractors.filter(
		(contractor) =>
			contractor.active && contractor.disciplineIds.includes(pin.disciplineId),
	);

	function submit() {
		const invalid = titleError(fields.title);
		if (invalid) return fields.setError(invalid);
		if (rooms.length > 0 && fields.roomId === "") {
			return fields.setRoomError("Escolha o cômodo.");
		}
		save.mutate(
			fieldsOf(
				pin.id,
				fields.title,
				fields.description,
				fields.roomId,
				fields.contractorId,
			),
			{
				onSuccess: onDone,
				onError: (failure) => meetWriteError(failure, fields, onDone, onGone),
			},
		);
	}

	const failed = save.isError && pinWriteError(save.error) === "other";

	return (
		<PinEditForm
			formId={formId}
			number={pin.number}
			names={names}
			title={fields.title}
			description={fields.description}
			roomId={fields.roomId}
			contractorId={fields.contractorId}
			error={fields.error}
			roomError={fields.roomError}
			companyError={fields.companyError}
			failed={failed}
			pending={save.isPending}
			rooms={rooms}
			currentRoomId={pin.roomId}
			currentContractorId={pin.contractorId}
			choices={choices}
			onTitle={(value) => {
				fields.setError(undefined);
				fields.setTitle(value.slice(0, PIN_TITLE_MAX_LENGTH));
			}}
			onDescription={fields.setDescription}
			onRoom={(value) => {
				fields.setRoomError(undefined);
				fields.setRoomId(value);
			}}
			onCompany={(value) => {
				fields.setCompanyError(undefined);
				fields.setContractorId(value);
			}}
			onSubmit={submit}
			onCancel={onDone}
		/>
	);
}

function useEditFields(pin: Pin, restored: PinEditFields | undefined) {
	const [title, setTitle] = useState(restored?.title ?? pin.title);
	const [description, setDescription] = useState(
		restored?.description ?? pin.description ?? "",
	);
	const [roomId, setRoomId] = useState(restored?.roomId ?? pin.roomId ?? "");
	const [contractorId, setContractorId] = useState(
		restored?.contractorId ?? pin.contractorId ?? "",
	);
	const [error, setError] = useState<string>();
	const [roomError, setRoomError] = useState<string>();
	const [companyError, setCompanyError] = useState<string>();
	return {
		title,
		setTitle,
		description,
		setDescription,
		roomId,
		setRoomId,
		contractorId,
		setContractorId,
		error,
		setError,
		roomError,
		setRoomError,
		companyError,
		setCompanyError,
	};
}

function meetWriteError(
	failure: unknown,
	fields: {
		setRoomError: (value: string) => void;
		setCompanyError: (value: string) => void;
	},
	onDone: () => void,
	onGone: () => void,
) {
	const kind = pinWriteError(failure);
	if (kind === "delivered") {
		toast("A obra foi entregue: os pins não podem mais ser alterados.");
		return onDone();
	}
	if (kind === "gone") {
		toast("Este pin não está mais na planta.");
		return onGone();
	}
	if (kind === "room")
		return fields.setRoomError("Escolha um cômodo deste local.");
	if (kind === "contractor") {
		return fields.setCompanyError(
			"Escolha uma empresa ativa desta disciplina.",
		);
	}
}

function fieldsOf(
	pinId: string,
	title: string,
	description: string,
	roomId: string,
	contractorId: string,
): PinEditFields {
	const text = description.trim();
	return {
		pinId,
		title: title.trim(),
		description: text.length === 0 ? null : text,
		roomId: roomId === "" ? null : roomId,
		contractorId: contractorId === "" ? null : contractorId,
	};
}
