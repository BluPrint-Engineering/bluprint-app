import { Camera, Ellipsis } from "lucide-react";
import { useState } from "react";
import { PersonAvatar } from "@/components/PersonAvatar";

interface PhotoCircleProps {
	name: string;
	image?: string | null | undefined;
	onClick: () => void;
}

/** The profile photo as a button: adds a photo when there is none, opens change or remove when there is. */
export function PhotoCircle({ name, image, onClick }: PhotoCircleProps) {
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	const [pressed, setPressed] = useState(false);
	const hasPhoto = Boolean(image);
	const active = hovered || focused || pressed;
	const Badge = hasPhoto ? Ellipsis : Camera;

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
			onFocus={() => setFocused(true)}
			onBlur={() => setFocused(false)}
			className="group relative inline-flex data-[active=true]:**:data-[slot=avatar-fallback]:text-transparent min-h-(--tap-min) min-w-(--tap-min) cursor-pointer rounded-full outline-none focus-visible:shadow-(--shadow-focus)"
		>
			<PersonAvatar name={name} image={image} size="xl" />
			<span
				aria-hidden="true"
				className="absolute inset-0 flex items-center justify-center rounded-full bg-overlay px-4 text-center text-sm font-semibold text-background dark:text-foreground opacity-0 transition-opacity duration-(--duration-fast) group-data-[active=true]:opacity-100"
			>
				{hasPhoto ? "Trocar ou remover" : "Adicionar foto"}
			</span>
			<span
				aria-hidden="true"
				data-testid="photo-badge"
				data-kind={hasPhoto ? "menu" : "camera"}
				className="absolute right-0 bottom-0 flex size-9 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground"
			>
				<Badge className="size-5" />
			</span>
		</button>
	);
}
