import type { LucideIcon } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef } from "react";
import { HelpTip } from "@/components/HelpTip";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Drawer,
	DrawerBody,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { useVisualViewportBox } from "@/lib/useVisualViewportBox";

interface FormDialogProps {
	title: string;
	description?: string;
	help?: string;
	submitLabel: string;
	SubmitIcon?: LucideIcon;
	pendingLabel: string;
	pending: boolean;
	submitDisabled?: boolean;
	formId: string;
	onSubmit: () => void;
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
	children: ReactNode;
}

function firstField(formId: string) {
	return document
		.getElementById(formId)
		?.querySelector<HTMLElement>(
			"textarea, input:not([type=radio]):not([type=checkbox])",
		);
}

function focusNow(formId: string, event: Event) {
	const field = firstField(formId);
	if (!field) return;
	event.preventDefault();
	field.focus();
}

// iOS scrolls the page under the sheet when the keyboard rises mid-slide.
function focusAfterSlide(
	formId: string,
	event: Event,
	cancelRef: { current: (() => void) | undefined },
) {
	const field = firstField(formId);
	const sheet = field?.closest<HTMLElement>("[data-slot=drawer-content]");
	if (!field || !sheet) return;
	event.preventDefault();
	sheet.focus({ preventScroll: true });
	let timer = 0;
	const focus = () => {
		cancelRef.current?.();
		if (document.activeElement === sheet) field.focus({ preventScroll: true });
	};
	cancelRef.current = () => {
		window.clearTimeout(timer);
		sheet.removeEventListener("animationend", focus);
		cancelRef.current = undefined;
	};
	sheet.addEventListener("animationend", focus);
	timer = window.setTimeout(focus, 600);
}

// Radix closes the dialog on Escape in the capture phase, before an open
// combobox's own Escape can close just its list.
function keepDialogWhileListOpen(event: KeyboardEvent) {
	if (
		event.target instanceof HTMLElement &&
		event.target.matches('[role="combobox"][aria-expanded="true"]')
	) {
		event.preventDefault();
	}
}

export function FormDialog({
	title,
	description,
	help,
	submitLabel,
	SubmitIcon,
	pendingLabel,
	pending,
	submitDisabled = false,
	formId,
	onSubmit,
	onClose,
	returnFocus,
	children,
}: FormDialogProps) {
	const desktop = useIsDesktop();
	const keyboardBox = useVisualViewportBox(formId);

	function focusOpener(event: Event) {
		event.preventDefault();
		returnFocus()?.focus();
	}

	const focusFirstField = (event: Event) => focusNow(formId, event);
	const cancelFocus = useRef<() => void>(undefined);
	useEffect(() => () => cancelFocus.current?.(), []);
	const focusFirstFieldAfterSlide = (event: Event) =>
		focusAfterSlide(formId, event, cancelFocus);

	const form = (
		<form
			id={formId}
			noValidate
			className="grid gap-(--space-4)"
			onSubmit={(event: FormEvent) => {
				event.preventDefault();
				onSubmit();
			}}
		>
			{children}
		</form>
	);

	const actions = (size: "default" | "lg", className?: string) => (
		<>
			<Button
				type="submit"
				form={formId}
				size={size}
				disabled={pending || submitDisabled}
				className={className}
			>
				{pending ? (
					<Spinner aria-hidden />
				) : (
					SubmitIcon && <SubmitIcon aria-hidden="true" />
				)}
				{pending ? pendingLabel : submitLabel}
			</Button>
			<Button
				type="button"
				variant="outline"
				size={size}
				disabled={pending}
				className={className}
				onClick={onClose}
			>
				Cancelar
			</Button>
		</>
	);

	function handleOpenChange(open: boolean) {
		if (!open && !pending) onClose();
	}

	if (desktop) {
		return (
			<Dialog open onOpenChange={handleOpenChange}>
				<DialogContent
					onOpenAutoFocus={focusFirstField}
					onCloseAutoFocus={focusOpener}
					onEscapeKeyDown={keepDialogWhileListOpen}
					{...(description === undefined && { "aria-describedby": undefined })}
				>
					<DialogHeader>
						{help ? (
							<HelpTip
								section={title}
								title={<DialogTitle>{title}</DialogTitle>}
							>
								{help}
							</HelpTip>
						) : (
							<DialogTitle>{title}</DialogTitle>
						)}
						{description !== undefined && (
							<DialogDescription>{description}</DialogDescription>
						)}
					</DialogHeader>
					{form}
					<DialogFooter className="flex-row-reverse justify-start">
						{actions("default")}
					</DialogFooter>
				</DialogContent>
			</Dialog>
		);
	}

	return (
		<Drawer
			open
			onOpenChange={handleOpenChange}
			dismissible={!pending}
			repositionInputs={false}
		>
			<DrawerContent
				style={keyboardBox}
				onOpenAutoFocus={focusFirstFieldAfterSlide}
				onCloseAutoFocus={focusOpener}
				onEscapeKeyDown={keepDialogWhileListOpen}
				{...(description === undefined && { "aria-describedby": undefined })}
			>
				<DrawerHeader>
					{help ? (
						<HelpTip section={title} title={<DrawerTitle>{title}</DrawerTitle>}>
							{help}
						</HelpTip>
					) : (
						<DrawerTitle>{title}</DrawerTitle>
					)}
					{description !== undefined && (
						<DrawerDescription>{description}</DrawerDescription>
					)}
				</DrawerHeader>
				<DrawerBody>{form}</DrawerBody>
				<DrawerFooter className={keyboardBox ? "flex-row" : "flex-col"}>
					{actions("lg", keyboardBox ? "flex-1" : "w-full")}
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
