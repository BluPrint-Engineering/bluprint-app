import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_BASEMENTS } from "../../draft/wizardDraftFormat";

export function BasementsField({
	count,
	onCountChange,
}: {
	count: number;
	onCountChange: (count: number) => void;
}) {
	return (
		<div className="flex min-h-(--tap-min) flex-wrap items-center justify-between gap-x-(--space-3) gap-y-(--space-1) py-(--space-1)">
			<div className="grid gap-0">
				<span className="font-medium">Subsolos</span>
				<span className="text-sm text-muted-foreground">
					A garagem e outras áreas do subsolo entram no passo 2.
				</span>
			</div>
			<div className="flex items-center gap-(--space-2)">
				<Button
					type="button"
					variant="outline"
					size="icon"
					aria-label="Um subsolo a menos"
					disabled={count <= 0}
					onClick={() => onCountChange(count - 1)}
				>
					<Minus aria-hidden="true" className="size-5" />
				</Button>
				<span
					aria-live="polite"
					className="min-w-10 text-center font-mono text-lg font-semibold"
				>
					{count}
				</span>
				<Button
					type="button"
					variant="outline"
					size="icon"
					aria-label="Um subsolo a mais"
					disabled={count >= MAX_BASEMENTS}
					onClick={() => onCountChange(count + 1)}
				>
					<Plus aria-hidden="true" className="size-5" />
				</Button>
			</div>
		</div>
	);
}
