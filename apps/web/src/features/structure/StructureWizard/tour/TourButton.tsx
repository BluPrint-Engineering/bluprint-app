import { GraduationCap } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";

export function TourButton({
	onClick,
	buttonRef,
}: {
	onClick: () => void;
	buttonRef: Ref<HTMLButtonElement>;
}) {
	return (
		<Button
			ref={buttonRef}
			type="button"
			variant="ghost"
			onClick={onClick}
			className="text-muted-foreground hover:text-foreground"
		>
			<GraduationCap aria-hidden="true" />
			Tutorial
		</Button>
	);
}
