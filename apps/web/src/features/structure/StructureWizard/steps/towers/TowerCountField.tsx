import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TowerCountField({
	count,
	onCountChange,
}: {
	count: number;
	onCountChange: (count: number) => void;
}) {
	return (
		<>
			<div className="flex flex-wrap items-center justify-between gap-(--space-3)">
				<span className="font-medium">Quantas torres?</span>
				<div className="flex items-center gap-(--space-2)">
					<Button
						type="button"
						variant="outline"
						size="icon"
						aria-label="Uma torre a menos"
						disabled={count <= 1}
						onClick={() => onCountChange(count - 1)}
					>
						<Minus aria-hidden="true" className="size-5" />
					</Button>
					<span
						aria-live="polite"
						className="min-w-12 text-center font-mono text-lg font-semibold"
					>
						{count}
					</span>
					<Button
						type="button"
						variant="outline"
						size="icon"
						aria-label="Uma torre a mais"
						onClick={() => onCountChange(count + 1)}
					>
						<Plus aria-hidden="true" className="size-5" />
					</Button>
				</div>
			</div>
			{count === 1 && (
				<p className="text-sm text-muted-foreground">
					Com uma torre só, ela não aparece na navegação: a obra abre direto na
					fachada.
				</p>
			)}
		</>
	);
}
