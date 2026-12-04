import type { Ref } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { duplicateLine, duplicateOverText } from "../reserveText";

export function DuplicateCount({
	id,
	title,
	toCreate,
	remaining,
	pending,
	admin,
	alterReservation,
	onAlterReservation,
}: {
	id: string;
	title: string;
	toCreate: number;
	remaining: number | undefined;
	pending: boolean;
	admin: boolean;
	alterReservation: Ref<HTMLButtonElement>;
	onAlterReservation: () => void;
}) {
	const over = remaining !== undefined && toCreate > remaining;
	if (toCreate === 0) return null;
	if (over) {
		return (
			<Alert variant="destructive" id={id}>
				<AlertDescription>
					{duplicateOverText(title, toCreate, remaining)}
					{admin && (
						<>
							{" "}
							<button
								ref={alterReservation}
								type="button"
								className="relative underline underline-offset-3 after:absolute after:-inset-y-3 after:inset-x-0 hover:text-foreground"
								onClick={onAlterReservation}
							>
								Alterar reserva
							</button>
						</>
					)}
				</AlertDescription>
			</Alert>
		);
	}
	if (pending) return <Skeleton className="h-5 w-4/5" aria-hidden="true" />;
	if (remaining === undefined) return null;
	return (
		<p id={id} className="text-sm text-muted-foreground">
			{duplicateLine(toCreate, remaining)}
		</p>
	);
}
