import type { Typology } from "@bluprint/shared";
import {
	type ParsedLocation,
	useNavigate,
	useRouter,
	useSearch,
} from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { Plan } from "./buildPlan";
import {
	type DisciplineDefaults,
	disciplinesByLocation,
} from "./disciplineAdjustments";
import { type LocationCheck, locationCheck } from "./locationCheck";
import { cellId } from "./PlanCells";
import { catalogOf, typologyNameOf } from "./typologyCatalog";
import type { WizardDraft } from "./wizardDraft";
import { combinedDisciplines } from "./wizardDraftDisciplines";

const WIZARD_ROUTE = "/_authenticated/projects/$projectId/structure/new";
const WIZARD_PATH = "/projects/$projectId/structure/new";

export const CHECK_TITLE_ATTRIBUTE = "data-location-check-title";
export const CHECK_ATTRIBUTE = "data-location-check";

declare module "@tanstack/react-router" {
	interface HistoryState {
		wizardCheckOpened?: boolean;
	}
}

export interface OpenCheck extends LocationCheck {
	address: string;
	unit: boolean;
}

export interface LocationChecks {
	current: OpenCheck | undefined;
	open: (address: string) => void;
	close: () => void;
	typologyName: (key: string | null) => string | undefined;
}

function checkParam(location: ParsedLocation) {
	const params = new URLSearchParams(location.searchStr);
	const check = params.get("check");
	params.delete("check");
	return { check, rest: params.toString() };
}

function onlyCheckChanged(
	from: ParsedLocation | undefined,
	to: ParsedLocation,
): boolean {
	if (!from || from.pathname !== to.pathname) return false;
	const before = checkParam(from);
	const after = checkParam(to);
	return before.check !== after.check && before.rest === after.rest;
}

function useScrollKeptAcrossChecks() {
	const router = useRouter();
	useEffect(() => {
		let kept: { left: number; top: number } | undefined;
		const offBeforeLoad = router.subscribe(
			"onBeforeLoad",
			({ fromLocation, toLocation }) => {
				kept = onlyCheckChanged(fromLocation, toLocation)
					? { left: window.scrollX, top: window.scrollY }
					: undefined;
			},
		);
		const offRendered = router.subscribe("onRendered", () => {
			if (kept) window.scrollTo(kept);
			kept = undefined;
		});
		return () => {
			offBeforeLoad();
			offRendered();
		};
	}, [router]);
}

export function useLocationCheck({
	plan,
	draft,
	existing,
	projectDisciplines,
	onPreview,
}: {
	plan: Plan;
	draft: WizardDraft;
	existing: readonly Typology[];
	projectDisciplines: readonly DisciplineDefaults[];
	onPreview: boolean;
}): LocationChecks {
	const router = useRouter();
	const navigate = useNavigate({ from: WIZARD_PATH });
	const requested = useSearch({
		from: WIZARD_ROUTE,
		select: ({ check }) => check,
	});
	const openedHere = useRef<string>(undefined);
	const closing = useRef(false);
	const shownBefore = useRef(requested);
	useScrollKeptAcrossChecks();

	const current = useMemo((): OpenCheck | undefined => {
		if (!onPreview || requested === undefined) return undefined;
		const disciplines = combinedDisciplines(
			draft,
			projectDisciplines,
		).disciplines;
		const receiver = plan.disciplineLocations.filter(
			({ address }) => address === requested,
		);
		const check = locationCheck({
			address: requested,
			plan,
			draft,
			existingTypologies: existing,
			disciplines,
			linkedDisciplines: disciplinesByLocation(
				receiver,
				disciplines,
				draft.adjustments,
			),
		});
		return (
			check && {
				...check,
				address: requested,
				unit: receiver[0]?.type === "unit",
			}
		);
	}, [onPreview, requested, plan, draft, existing, projectDisciplines]);

	useEffect(() => {
		if (onPreview || requested === undefined) return;
		void navigate({
			search: ({ check: _, ...rest }) => rest,
			replace: true,
			resetScroll: false,
			state: true,
		});
	}, [onPreview, requested, navigate]);

	useEffect(() => {
		if (current === undefined || openedHere.current !== requested) return;
		openedHere.current = undefined;
		document.querySelector<HTMLElement>(`[${CHECK_TITLE_ATTRIBUTE}]`)?.focus();
	}, [current, requested]);

	useEffect(() => {
		closing.current = false;
		const closed = shownBefore.current;
		shownBefore.current = requested;
		if (closed === undefined || requested !== undefined) return;
		const focused = document.activeElement;
		const focusLost =
			focused === null ||
			focused === document.body ||
			focused.closest(`[${CHECK_ATTRIBUTE}]`) !== null;
		if (focusLost) {
			document.getElementById(cellId(closed))?.focus({ preventScroll: true });
		}
	}, [requested]);

	const open = useCallback(
		(address: string) => {
			openedHere.current = address;
			void navigate({
				search: (search) => ({ ...search, check: address }),
				state: { wizardCheckOpened: true },
				resetScroll: false,
			});
		},
		[navigate],
	);

	const close = useCallback(() => {
		const { search, state } = router.state.location;
		if (search.check === undefined || closing.current) return;
		closing.current = true;
		if (state.wizardCheckOpened) {
			router.history.back();
			return;
		}
		void navigate({
			search: ({ check: _, ...rest }) => rest,
			replace: true,
			resetScroll: false,
			state: true,
		});
	}, [router, navigate]);

	const catalog = useMemo(() => catalogOf(draft, existing), [draft, existing]);
	const typologyName = useCallback(
		(key: string | null) => typologyNameOf(catalog, key),
		[catalog],
	);

	return { current, open, close, typologyName };
}
