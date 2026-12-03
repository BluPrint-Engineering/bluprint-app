import { CircleCheck, Lock, X } from "lucide-react";
import type { ComponentProps, Ref } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";

const DELIVER_FAILED =
	"Não foi possível entregar a obra. Confira sua conexão e tente de novo.";

const CONSEQUENCES = [
	{
		Icon: Lock,
		text: "Ninguém mais cria, altera ou exclui pins, fotos, plantas, estrutura, equipe, disciplinas, empresas executoras ou o nome da obra: nada mais na obra muda.",
	},
	{ Icon: X, text: "A obra não pode ser reaberta." },
	{
		Icon: CircleCheck,
		text: "Os relatórios continuam disponíveis para exportar.",
	},
];

export function Consequences(props: ComponentProps<"div">) {
	return (
		<div className="grid gap-(--space-4)" {...props}>
			<p>A entrega fecha a obra de vez. Depois de confirmar:</p>
			<ul className="grid gap-(--space-2)">
				{CONSEQUENCES.map(({ Icon, text }) => (
					<li
						key={text}
						className="grid grid-cols-[18px_minmax(0,1fr)] gap-(--space-2)"
					>
						<Icon
							className="mt-px size-4.5 text-muted-foreground"
							aria-hidden
						/>
						<span className="text-pretty">{text}</span>
					</li>
				))}
			</ul>
		</div>
	);
}

export function Confirmation({
	checkboxRef,
	id,
	acknowledged,
	sending,
	failed,
	onAcknowledge,
}: {
	checkboxRef: Ref<HTMLButtonElement>;
	id: string;
	acknowledged: boolean;
	sending: boolean;
	failed: boolean;
	onAcknowledge: (acknowledged: boolean) => void;
}) {
	return (
		<div className="grid gap-(--space-4)">
			<Field orientation="horizontal" className="items-start gap-(--space-3)">
				<Checkbox
					ref={checkboxRef}
					id={id}
					checked={acknowledged}
					disabled={sending}
					className="mt-0.5"
					onCheckedChange={(checked) => onAcknowledge(checked === true)}
				/>
				<FieldLabel htmlFor={id} className="text-sm">
					Entendi que a obra não poderá ser reaberta.
				</FieldLabel>
			</Field>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>{DELIVER_FAILED}</AlertDescription>
				</Alert>
			)}
		</div>
	);
}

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
