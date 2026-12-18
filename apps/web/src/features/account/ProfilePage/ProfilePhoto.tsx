import { useRef, useState } from "react";
import { TextLines } from "@/components/TextLines";
import { useIsDesktop } from "@/lib/useIsDesktop";
import type { ProfilePhotoChange } from "../api";
import { PhotoCircle } from "../photo/PhotoCircle";
import {
	type OpenedPhoto,
	openProfilePhoto,
} from "../photo/reduceProfilePhoto";
import { PhotoEditor } from "./PhotoEditor";
import { PhotoOptions } from "./PhotoOptions";

const UNREADABLE = "Não foi possível abrir essa foto.\nEscolha outra.";

export function ProfilePhoto({
	name,
	image,
	disabled,
	onChange,
}: {
	name: string;
	image: string | null | undefined;
	disabled: boolean;
	onChange: (photo: ProfilePhotoChange) => void;
}) {
	const desktop = useIsDesktop();
	const box = useRef<HTMLDivElement>(null);
	const input = useRef<HTMLInputElement>(null);
	const [options, setOptions] = useState(false);
	const [opened, setOpened] = useState<OpenedPhoto | null>(null);
	const [unreadable, setUnreadable] = useState(false);

	async function open(file: File) {
		try {
			setOpened(await openProfilePhoto(file));
			setUnreadable(false);
		} catch {
			setUnreadable(true);
		}
	}
	function choose() {
		setOptions(false);
		input.current?.click();
	}
	function focusCircle(event: Event) {
		event.preventDefault();
		box.current?.querySelector("button")?.focus();
	}

	const circle = (
		<PhotoCircle
			name={name}
			image={image}
			onClick={() => {
				if (disabled) return;
				if (!image) choose();
				else if (!desktop) setOptions(true);
			}}
		/>
	);
	return (
		<div
			ref={box}
			className="grid justify-items-center gap-(--space-3) md:justify-items-start"
		>
			<input
				ref={input}
				type="file"
				accept="image/*"
				hidden
				data-testid="profile-photo-input"
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = "";
					if (file) void open(file);
				}}
			/>
			{image ? (
				<PhotoOptions
					desktop={desktop}
					disabled={disabled}
					open={options}
					onOpenChange={setOptions}
					onReplace={choose}
					onRemove={() => {
						setOptions(false);
						setUnreadable(false);
						onChange("removed");
					}}
					onCloseAutoFocus={focusCircle}
				>
					{circle}
				</PhotoOptions>
			) : (
				circle
			)}
			{unreadable && (
				<p
					role="alert"
					className="text-center text-sm text-destructive md:text-start"
				>
					<TextLines>{UNREADABLE}</TextLines>
				</p>
			)}
			{opened && (
				<PhotoEditor
					photo={opened}
					onCancel={() => setOpened(null)}
					onUse={(dataUrl) => {
						setOpened(null);
						onChange({ dataUrl });
					}}
					onCloseAutoFocus={focusCircle}
				/>
			)}
		</div>
	);
}
