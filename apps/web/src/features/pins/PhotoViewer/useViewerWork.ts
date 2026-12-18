import { useEffect, useRef, useState } from "react";
import { ImageUnreadableError } from "@/features/files/reduceImage";

export const VIEWER_FAILED = "Não foi possível salvar a foto. Tente de novo.";
export const VIEWER_UNREADABLE = "Não consegui abrir a foto. Escolha outra.";

/** Runs one viewer action at a time; the result says whether it worked, so the caller can stay on a failure. */
export function useViewerWork() {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const mounted = useRef(true);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);

	async function run(work: () => Promise<void>): Promise<boolean> {
		setError(null);
		setBusy(true);
		try {
			await work();
			return true;
		} catch (err) {
			if (mounted.current) {
				setError(
					err instanceof ImageUnreadableError
						? VIEWER_UNREADABLE
						: VIEWER_FAILED,
				);
			}
			return false;
		} finally {
			if (mounted.current) setBusy(false);
		}
	}

	return { busy, error, run, stillOpen: () => mounted.current };
}
