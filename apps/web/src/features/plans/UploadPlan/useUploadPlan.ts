import { useCallback, useEffect, useRef, useState } from "react";
import type { PageArea } from "../pdf/pageArea";
import {
	closeOpenedFile,
	type OpenedFile,
	openPlanFile,
	type UploadProblem,
} from "./file/openedFile";
import { checkPlanFile, type PlanFileKind } from "./file/planFile";
import type { UploadStep } from "./steps/steps";

export type UploadState =
	| { kind: "empty" }
	| { kind: "opening"; file: File; opening: PlanFileKind }
	| OpenedFile;

export function useUploadPlan(pdfAllowed: boolean) {
	const [state, setState] = useState<UploadState>({ kind: "empty" });
	const [problem, setProblem] = useState<UploadProblem | null>(null);
	const [page, setPage] = useState<number | null>(null);
	const [crop, setCrop] = useState<PageArea | null>(null);
	const [step, setStep] = useState<UploadStep>("page");
	const attempt = useRef(0);
	const opened = useRef<OpenedFile | null>(null);

	const replaceOpened = useCallback((next: OpenedFile | null) => {
		if (opened.current) closeOpenedFile(opened.current);
		opened.current = next;
	}, []);

	useEffect(
		() => () => {
			attempt.current += 1;
			replaceOpened(null);
		},
		[replaceOpened],
	);

	const choose = useCallback(
		async (file: File) => {
			const check = checkPlanFile(file, pdfAllowed);
			if (!check.ok) {
				setProblem(check.problem);
				return;
			}
			attempt.current += 1;
			const current = attempt.current;
			replaceOpened(null);
			setProblem(null);
			setPage(null);
			setCrop(null);
			setState({ kind: "opening", file, opening: check.kind });
			const result = await openPlanFile(file, check.kind);
			if (current !== attempt.current) {
				if (result.ok) closeOpenedFile(result.opened);
				return;
			}
			if (!result.ok) {
				setState({ kind: "empty" });
				setProblem(result.problem);
				return;
			}
			replaceOpened(result.opened);
			setState(result.opened);
			const pdf = result.opened.kind === "pdf" ? result.opened.pdf : null;
			setPage(pdf?.pageCount === 1 ? 1 : null);
			setStep(pdf ? "page" : "preview");
		},
		[pdfAllowed, replaceOpened],
	);

	const commands = useUploadCommands({
		page,
		setPage,
		setCrop,
		setStep,
		setState,
		setProblem,
		replaceOpened,
		attempt,
		choose,
	});

	return {
		state,
		problem,
		page,
		crop,
		setCrop,
		step,
		setStep,
		choose,
		...commands,
	};
}

function useUploadCommands({
	page,
	setPage,
	setCrop,
	setStep,
	setState,
	setProblem,
	replaceOpened,
	attempt,
	choose,
}: {
	page: number | null;
	setPage: (page: number | null) => void;
	setCrop: (crop: PageArea | null) => void;
	setStep: (step: UploadStep) => void;
	setState: (state: UploadState) => void;
	setProblem: (problem: UploadProblem | null) => void;
	replaceOpened: (next: OpenedFile | null) => void;
	attempt: { current: number };
	choose: (file: File) => Promise<void>;
}) {
	const selectPage = useCallback(
		(next: number) => {
			if (next !== page) setCrop(null);
			setPage(next);
		},
		[page, setCrop, setPage],
	);
	const clearPage = useCallback(() => {
		setPage(null);
		setCrop(null);
		setStep("page");
	}, [setCrop, setPage, setStep]);
	const reset = useCallback(() => {
		attempt.current += 1;
		replaceOpened(null);
		setState({ kind: "empty" });
		setProblem(null);
		setPage(null);
		setCrop(null);
		setStep("page");
	}, [attempt, replaceOpened, setCrop, setPage, setProblem, setState, setStep]);
	const reopen = useCallback(
		async (
			file: File,
			restored: { page: number | null; crop: PageArea | null },
		) => {
			await choose(file);
			setPage(restored.page);
			setCrop(restored.crop);
			setStep("details");
		},
		[choose, setCrop, setPage, setStep],
	);
	return { selectPage, clearPage, reset, reopen };
}
