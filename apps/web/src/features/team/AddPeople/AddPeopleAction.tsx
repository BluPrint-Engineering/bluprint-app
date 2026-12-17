import type { ProjectSummary } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { type Ref, useRef, useState } from "react";
import { BottomBar } from "@/components/BottomBar";
import { Button } from "@/components/ui/button";
import { useSessionDraft } from "@/features/auth";
import { type AddPeopleEntry, teamAdditionDraftSchema } from "../api";
import { ADD_PEOPLE } from "./addPeopleText";

export function canAddPeople(project: ProjectSummary) {
	return project.status === "active" && project.role !== "assistant";
}

export function useAddPeople(entry: AddPeopleEntry = "team") {
	const restored = useSessionDraft("add-people", (variables) => {
		const draft = teamAdditionDraftSchema.safeParse(variables);
		return draft.success && draft.data.entry === entry ? draft.data : undefined;
	});
	const [draft, setDraft] = useState(restored);
	const [open, setOpen] = useState(restored !== undefined);
	const opener = useRef<HTMLButtonElement>(null);
	return {
		restored: draft,
		open,
		opener,
		show: () => setOpen(true),
		hide: () => {
			setDraft(undefined);
			setOpen(false);
		},
	};
}

export function AddPeopleButton({
	ref,
	size,
	className,
	onClick,
}: {
	ref: Ref<HTMLButtonElement>;
	size: "default" | "lg";
	className?: string;
	onClick: () => void;
}) {
	return (
		<Button
			ref={ref}
			type="button"
			size={size}
			className={className}
			onClick={onClick}
		>
			<Plus className="size-5" aria-hidden="true" />
			{ADD_PEOPLE}
		</Button>
	);
}

export function AddPeopleBar({
	opener,
	onClick,
}: {
	opener: Ref<HTMLButtonElement>;
	onClick: () => void;
}) {
	return (
		<BottomBar>
			<AddPeopleButton
				ref={opener}
				size="lg"
				className="flex-1"
				onClick={onClick}
			/>
		</BottomBar>
	);
}
