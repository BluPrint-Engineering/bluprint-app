import { Mail } from "lucide-react";
import { cn } from "@/lib/utils";

export function MailAvatar({ size = "default" }: { size?: "default" | "sm" }) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"grid shrink-0 place-items-center rounded-full border border-dashed border-input bg-muted text-muted-foreground",
				size === "sm" ? "size-7 [&>svg]:size-3.5" : "size-9 [&>svg]:size-4.5",
			)}
		>
			<Mail />
		</span>
	);
}
