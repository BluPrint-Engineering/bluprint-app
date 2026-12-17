import { useRef, useState } from "react";
import { useController } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Drawer,
	DrawerBody,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerTitle,
} from "@/components/ui/drawer";
import { Field, FieldError } from "@/components/ui/field";
import { useIsDesktop } from "@/lib/useIsDesktop";

const documents = {
	terms: {
		title: "Termos de uso",
		text: "Os termos de uso do BluPrint estão em elaboração.",
	},
	privacy: {
		title: "Política de privacidade",
		text: "A política de privacidade do BluPrint está em elaboração.",
	},
};

type DocumentKey = keyof typeof documents;
const documentClassName =
	"inline text-start font-medium text-primary underline underline-offset-3 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2";

export function InviteTermsField() {
	const { field, fieldState } = useController<{ terms: boolean }, "terms">({
		name: "terms",
	});
	const [open, setOpen] = useState<DocumentKey | null>(null);
	const opener = useRef<HTMLButtonElement | null>(null);

	function returnFocus(event: Event) {
		event.preventDefault();
		opener.current?.focus({ preventScroll: true });
	}

	return (
		<Field data-invalid={!!fieldState.error}>
			<div className="flex min-h-(--tap-min) items-center gap-3">
				<Checkbox
					ref={field.ref}
					checked={field.value}
					className="size-6 after:-inset-2.5"
					onCheckedChange={(checked) => field.onChange(checked === true)}
					onBlur={field.onBlur}
					aria-labelledby="invite-accept-terms"
					aria-describedby={fieldState.error ? "invite-terms-error" : undefined}
					aria-invalid={!!fieldState.error}
					aria-required="true"
				/>
				<p id="invite-accept-terms" className="text-base">
					Aceito os{" "}
					<button
						type="button"
						className={documentClassName}
						onClick={(event) => {
							opener.current = event.currentTarget;
							setOpen("terms");
						}}
					>
						termos de uso
					</button>{" "}
					e a{" "}
					<button
						type="button"
						className={documentClassName}
						onClick={(event) => {
							opener.current = event.currentTarget;
							setOpen("privacy");
						}}
					>
						política de privacidade
					</button>
				</p>
			</div>
			{fieldState.error && (
				<FieldError id="invite-terms-error" errors={[fieldState.error]} />
			)}
			{open && (
				<LegalDocument
					document={open}
					close={() => setOpen(null)}
					returnFocus={returnFocus}
				/>
			)}
		</Field>
	);
}

function LegalDocument({
	document,
	close,
	returnFocus,
}: {
	document: DocumentKey;
	close: () => void;
	returnFocus: (event: Event) => void;
}) {
	const desktop = useIsDesktop();
	const { title, text } = documents[document];
	const onOpenChange = (open: boolean) => {
		if (!open) close();
	};

	if (desktop) {
		return (
			<Dialog open onOpenChange={onOpenChange}>
				<DialogContent onCloseAutoFocus={returnFocus}>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{text}</DialogDescription>
					<Button type="button" className="justify-self-end" onClick={close}>
						Fechar
					</Button>
				</DialogContent>
			</Dialog>
		);
	}

	return (
		<Drawer open onOpenChange={onOpenChange}>
			<DrawerContent onCloseAutoFocus={returnFocus}>
				<DrawerBody className="grid gap-(--space-3) pt-(--space-4)">
					<DrawerTitle>{title}</DrawerTitle>
					<DrawerDescription>{text}</DrawerDescription>
				</DrawerBody>
				<DrawerFooter>
					<Button type="button" size="lg" onClick={close}>
						Fechar
					</Button>
				</DrawerFooter>
			</DrawerContent>
		</Drawer>
	);
}
