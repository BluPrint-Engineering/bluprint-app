import { type ReactNode, useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export function CheckRow({
	checked,
	onCheckedChange,
	detail,
	disabled = false,
	children,
}: {
	checked: boolean | "indeterminate";
	onCheckedChange: (next: boolean) => void;
	detail?: string | undefined;
	disabled?: boolean;
	children: ReactNode;
}) {
	const boxId = useId();
	const nameId = useId();
	const detailId = useId();

	return (
		<li className="border-t border-border first:border-t-0">
			<label
				htmlFor={boxId}
				className={cn(
					"flex min-h-14 items-center gap-(--space-3) px-(--space-4) py-(--space-2)",
					disabled ? "cursor-not-allowed" : "cursor-pointer",
				)}
			>
				<Checkbox
					id={boxId}
					checked={checked}
					disabled={disabled}
					aria-labelledby={nameId}
					aria-describedby={detail ? detailId : undefined}
					onCheckedChange={(next) => onCheckedChange(next === true)}
				/>
				<span className="grid min-w-0">
					<span
						id={nameId}
						className="text-base font-medium [overflow-wrap:anywhere]"
					>
						{children}
					</span>
					{detail && (
						<span id={detailId} className="text-sm text-muted-foreground">
							{detail}
						</span>
					)}
				</span>
			</label>
		</li>
	);
}
