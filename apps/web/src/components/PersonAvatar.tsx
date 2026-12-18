import { UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { initialsOf } from "@/utils/initialsOf";

export type PersonAvatarSize = "sm" | "default" | "lg" | "xl";

interface PersonAvatarProps {
	/** `null` is a person whose account was deleted. */
	name: string | null;
	image?: string | null | undefined;
	size?: PersonAvatarSize;
	className?: string;
}

/** Decorative: the caller puts the name beside it or labels the button that holds it. */
export function PersonAvatar({
	name,
	image,
	size = "default",
	className,
}: PersonAvatarProps) {
	if (name === null) {
		return (
			<Avatar
				size={size}
				aria-hidden="true"
				className={cn("bg-secondary ring-1 ring-input ring-inset", className)}
			>
				<AvatarFallback className="bg-secondary text-muted-foreground">
					<UserRound
						data-testid="deleted-account-icon"
						className="size-1/2"
						aria-hidden="true"
					/>
				</AvatarFallback>
			</Avatar>
		);
	}

	return (
		<Avatar size={size} aria-hidden="true" className={className}>
			{image && <AvatarImage src={image} alt="" />}
			<AvatarFallback>{initialsOf(name)}</AvatarFallback>
		</Avatar>
	);
}
