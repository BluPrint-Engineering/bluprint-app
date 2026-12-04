import { CircleCheck, Lock, X } from "lucide-react";
import type { ComponentProps } from "react";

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
