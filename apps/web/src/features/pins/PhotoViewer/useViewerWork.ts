import { useEffect, useRef, useState } from "react";
import { ImageUnreadableError } from "@/features/files/reduceImage";

export const VIEWER_FAILED = "Foto não salva.";
export const DELETE_FAILED = "Foto não apagada.";
export const VIEWER_UNREADABLE = "Não consegui abrir a foto.\nEscolha outra.";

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

	async function run(
		work: () => Promise<void>,
		failed = VIEWER_FAILED,
	): Promise<boolean> {
		setError(null);
		setBusy(true);
		try {
			await work();
			return true;
		} catch (err) {
			if (mounted.current) {
				setError(
					err instanceof ImageUnreadableError ? VIEWER_UNREADABLE : failed,
				);
			}
			return false;
		} finally {
			if (mounted.current) setBusy(false);
		}
	}

	return { busy, error, run, stillOpen: () => mounted.current };
}
