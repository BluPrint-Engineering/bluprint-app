import type { ProjectSummary } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { type Ref, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useSessionDraft } from "@/features/auth";
import { useBottomBarHeight } from "@/lib/useBottomBarHeight";
import { teamAdditionDraftSchema } from "../api";
import { ADD_PEOPLE } from "./addPeopleText";

export function canAddPeople(project: ProjectSummary) {
	return project.status === "active" && project.role !== "assistant";
}

function parseDraft(variables: unknown) {
	const draft = teamAdditionDraftSchema.safeParse(variables);
	return draft.success ? draft.data : undefined;
}

export function useAddPeople() {
	const restored = useSessionDraft("add-people", parseDraft);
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
	const bar = useRef<HTMLDivElement>(null);
	useBottomBarHeight(bar);
	return (
		<div
			ref={bar}
			className="fixed inset-x-0 bottom-0 z-20 border-t bg-background px-(--page-pad) pt-(--space-3) pb-[calc(var(--space-3)+env(safe-area-inset-bottom))]"
		>
			<AddPeopleButton
				ref={opener}
				size="lg"
				className="w-full"
				onClick={onClick}
			/>
		</div>
	);
}
