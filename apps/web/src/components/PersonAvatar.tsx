import { User } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/utils/initialsOf";

export type PersonAvatarSize = "sm" | "default" | "lg" | "xl";

interface PersonAvatarProps {
	name: string | null;
	image?: string | null | undefined;
	size?: PersonAvatarSize;
	className?: string;
	loading?: "lazy";
}

export function PersonAvatar({
	name,
	image,
	size = "default",
	className,
	loading,
}: PersonAvatarProps) {
	if (name === null) {
		return (
			<Avatar size={size} aria-hidden="true" className={className}>
				<AvatarFallback
					data-testid="deleted-account"
					className="rounded-full bg-secondary text-muted-foreground ring-1 ring-input ring-inset"
				>
					<User className="size-1/2" aria-hidden="true" />
				</AvatarFallback>
			</Avatar>
		);
	}

	const initials = initialsOf(name);
	const lazy = loading === "lazy" && Boolean(image);
	return (
		<Avatar size={size} aria-hidden="true" className={className}>
			{image &&
				(lazy ? (
					<LazyPhoto src={image} initials={initials} />
				) : (
					<AvatarImage src={image} alt="" />
				))}
			{!lazy && <AvatarFallback>{initials}</AvatarFallback>}
		</Avatar>
	);
}

// Radix Avatar fetches through `new Image()` before the element exists, so `loading` never defers that request.
function LazyPhoto({ src, initials }: { src: string; initials: string }) {
	const [shown, setShown] = useState(false);
	const [failed, setFailed] = useState(false);
	if (failed) return <AvatarFallback>{initials}</AvatarFallback>;
	return (
		<>
			<img
				src={src}
				alt=""
				loading="lazy"
				decoding="async"
				className={cn(
					"absolute inset-0 size-full object-cover",
					!shown && "opacity-0",
				)}
				onLoad={() => setShown(true)}
				onError={() => setFailed(true)}
			/>
			{!shown && <AvatarFallback>{initials}</AvatarFallback>}
		</>
	);
}
