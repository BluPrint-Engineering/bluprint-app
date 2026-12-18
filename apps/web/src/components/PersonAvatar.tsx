import { User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initialsOf } from "@/utils/initialsOf";

export type PersonAvatarSize = "sm" | "default" | "lg" | "xl";

interface PersonAvatarProps {
	name: string | null;
	image?: string | null | undefined;
	size?: PersonAvatarSize;
	className?: string;
}

export function PersonAvatar({
	name,
	image,
	size = "default",
	className,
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

	return (
		<Avatar size={size} aria-hidden="true" className={className}>
			{image && <AvatarImage src={image} alt="" />}
			<AvatarFallback>{initialsOf(name)}</AvatarFallback>
		</Avatar>
	);
}
