import { Camera, Ellipsis } from "lucide-react";
import { type FocusEvent, useState } from "react";
import { PersonAvatar } from "@/components/PersonAvatar";

interface PhotoCircleProps {
	name: string;
	image?: string | null | undefined;
	onClick: () => void;
}

/** The profile photo as a button: adds a photo when there is none, opens change or remove when there is. */
export function PhotoCircle({ name, image, onClick }: PhotoCircleProps) {
	const [hovered, setHovered] = useState(false);
	const [keyboardFocused, setKeyboardFocused] = useState(false);
	const [pressed, setPressed] = useState(false);
	const hasPhoto = Boolean(image);
	const active = hovered || keyboardFocused || pressed;
	const Glyph = hasPhoto ? Ellipsis : Camera;
	const action = hasPhoto ? "Trocar ou remover" : "Adicionar foto";

	// A click or tap focuses the button in Chrome without :focus-visible, so the veil must not stay on after it.
	function handleFocus(event: FocusEvent<HTMLButtonElement>) {
		setKeyboardFocused(event.currentTarget.matches(":focus-visible"));
	}

	return (
		<button
			type="button"
			aria-label={
				hasPhoto ? "Foto de perfil: trocar ou remover" : "Adicionar foto"
			}
			data-active={active}
			onClick={onClick}
			onPointerEnter={() => setHovered(true)}
			onPointerLeave={() => {
				setHovered(false);
				setPressed(false);
			}}
			onPointerDown={() => setPressed(true)}
			onPointerUp={() => setPressed(false)}
			onPointerCancel={() => setPressed(false)}
			onFocus={handleFocus}
			onBlur={() => setKeyboardFocused(false)}
			className="group relative inline-flex min-h-(--tap-min) min-w-(--tap-min) cursor-pointer rounded-full outline-none focus-visible:shadow-(--shadow-focus) active:translate-y-(--press-translate) **:data-[slot=avatar-fallback]:transition-colors **:data-[slot=avatar-fallback]:duration-(--duration) data-[active=true]:**:data-[slot=avatar-fallback]:text-transparent"
		>
			<PersonAvatar name={name} image={image} size="xl" />
			<span
				aria-hidden="true"
				className="absolute inset-0 flex flex-col items-center justify-center gap-(--space-1) rounded-full bg-overlay px-4 text-center text-sm font-medium text-background opacity-0 transition-opacity duration-(--duration) group-data-[active=true]:opacity-100 dark:text-foreground"
			>
				<Glyph className="size-6" />
				{action}
			</span>
			<span
				aria-hidden="true"
				data-testid="photo-badge"
				data-kind={hasPhoto ? "menu" : "camera"}
				className="absolute right-[calc(14.64%-20px)] bottom-[calc(14.64%-20px)] flex size-10 items-center justify-center rounded-full bg-background text-foreground shadow-[var(--ring-hairline),var(--shadow-md)]"
			>
				<Glyph className="size-5" />
			</span>
		</button>
	);
}
