import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { StateBlock } from "@/components/StateBlock";
import { Button } from "@/components/ui/button";

export const H1 =
	"text-[1.75rem] leading-[1.15] font-semibold tracking-tight text-balance md:text-4xl";

export function DeliveredBlock({ projectId }: { projectId: string }) {
	return (
		<StateBlock
			icon={Lock}
			title="A obra foi entregue"
			description={
				"A estrutura não pode mais ser alterada.\nDá para conferir tudo na fachada e na configuração."
			}
		>
			<Button asChild size="lg">
				<Link to="/projects/$projectId" params={{ projectId }}>
					Voltar para a obra
				</Link>
			</Button>
		</StateBlock>
	);
}
