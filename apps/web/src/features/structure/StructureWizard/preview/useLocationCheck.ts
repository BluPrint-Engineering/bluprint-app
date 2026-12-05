import type { Typology } from "@bluprint/shared";
import {
	type ParsedLocation,
	useNavigate,
	useRouter,
	useSearch,
} from "@tanstack/react-router";
import { type RefObject, useCallback, useEffect, useMemo, useRef } from "react";
import {
	type DisciplineDefaults,
	disciplinesByLocation,
} from "../draft/disciplineAdjustments";
import { catalogOf, typologyNameOf } from "../draft/typologyCatalog";
import { combinedDisciplines } from "../draft/wizardDraftDisciplines";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import type { Plan } from "../plan/buildPlan";
import { type LocationCheck, locationCheck } from "./locationCheck";
import { cellId } from "./PlanCells";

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

interface Scroll {
	left: number;
	top: number;
}

const scrollNow = (): Scroll => ({ left: window.scrollX, top: window.scrollY });

function useScrollKeptAcrossChecks(opening: RefObject<Scroll | undefined>) {
	const router = useRouter();
	useEffect(() => {
		let kept: Scroll | undefined;
		const offBeforeLoad = router.subscribe(
			"onBeforeLoad",
			({ fromLocation, toLocation }) => {
				kept = onlyCheckChanged(fromLocation, toLocation)
					? (opening.current ?? scrollNow())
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
	}, [router, opening]);
}

interface CheckSources {
	plan: Plan;
	draft: WizardDraft;
	existing: readonly Typology[];
	projectDisciplines: readonly DisciplineDefaults[];
	named: boolean;
}

function useCheckAt(
	address: string | undefined,
	{ plan, draft, existing, projectDisciplines, named }: CheckSources,
): OpenCheck | undefined {
	return useMemo(() => {
		if (address === undefined) return undefined;
		const disciplines = combinedDisciplines(
			draft,
			projectDisciplines,
		).disciplines;
		const receiver = plan.disciplineLocations.filter(
			(location) => location.address === address,
		);
		const check = locationCheck({
			address,
			plan,
			draft,
			existingTypologies: existing,
			disciplines,
			linkedDisciplines: disciplinesByLocation(
				receiver,
				disciplines,
				draft.adjustments,
			),
			named,
		});
		return check && { ...check, address, unit: receiver[0]?.type === "unit" };
	}, [address, plan, draft, existing, projectDisciplines, named]);
}

export function useLocationCheck({
	onPreview,
	...sources
}: CheckSources & { onPreview: boolean }): LocationChecks {
	const { draft, existing } = sources;
	const router = useRouter();
	const navigate = useNavigate({ from: WIZARD_PATH });
	const requested = useSearch({
		from: WIZARD_ROUTE,
		select: ({ check }) => check,
	});
	const openedHere = useRef<string>(undefined);
	const opening = useRef<Scroll>(undefined);
	const closing = useRef<string>(undefined);
	useScrollKeptAcrossChecks(opening);
	const current = useCheckAt(onPreview ? requested : undefined, sources);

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
		if (closing.current !== requested) closing.current = undefined;
	}, [requested]);

	const shown = current?.address;
	const shownBefore = useRef(shown);
	useEffect(() => {
		const closed = shownBefore.current;
		shownBefore.current = shown;
		if (closed === undefined || shown !== undefined) return;
		opening.current = undefined;
		const focused = document.activeElement;
		const focusLost =
			focused === null ||
			focused === document.body ||
			focused.closest(`[${CHECK_ATTRIBUTE}]`) !== null;
		if (focusLost) {
			document.getElementById(cellId(closed))?.focus({ preventScroll: true });
		}
	}, [shown]);

	const open = useCallback(
		(address: string) => {
			openedHere.current = address;
			opening.current = scrollNow();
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
		if (search.check === undefined || closing.current === search.check) return;
		closing.current = search.check;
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
