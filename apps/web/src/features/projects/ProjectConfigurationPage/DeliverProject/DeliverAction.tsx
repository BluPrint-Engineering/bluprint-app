import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export function DeliverAction({
	size,
	className,
	disabled,
	sending,
	onDeliver,
}: {
	size: "default" | "lg";
	className?: string | undefined;
	disabled: boolean;
	sending: boolean;
	onDeliver: () => void;
}) {
	return (
		<Button
			type="button"
			size={size}
			className={className}
			disabled={disabled}
			onClick={onDeliver}
		>
			{sending ? (
				<Spinner aria-hidden />
			) : (
				<CircleCheck className="size-4.5" aria-hidden />
			)}
			{sending ? "Entregando obra…" : "Entregar obra"}
		</Button>
	);
}
