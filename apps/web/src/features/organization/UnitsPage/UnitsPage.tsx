import { useQuery } from "@tanstack/react-query";
import { Building } from "lucide-react";
import { LockLine } from "@/components/LockLine";
import { StateBlock } from "@/components/StateBlock";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { organizationUnitsQueryOptions } from "../../account/api";
import { organizationReservationsQueryOptions } from "../api";
import { Frame } from "./Frame";
import { ReservationAlert } from "./ReservationAlert";
import {
	DesktopReservationList,
	PhoneReservationList,
} from "./ReservationList";
import {
	deliveredLine,
	reservationRows,
	unitsTotals,
} from "./reservationDrafts";
import { DesktopSaveFooter, PhoneSaveBar } from "./SaveControls";
import { UnitFigures } from "./UnitFigures";
import { UnitsLoading } from "./UnitsLoading";
import { useReservationDrafts } from "./useReservationDrafts";

export function UnitsPage() {
	const desktop = useIsDesktop();
	const reservations = useQuery(organizationReservationsQueryOptions);
	const units = useQuery(organizationUnitsQueryOptions);
	const editing = useReservationDrafts();
	const { drafts, touched, failure, saving } = editing;

	if (!reservations.data || !units.data) {
		return (
			<Frame>
				<UnitsLoading
					reservations={reservations}
					units={units}
					desktop={desktop}
				/>
			</Frame>
		);
	}

	const { items, delivered } = reservations.data;
	const { contracted } = units.data;
	const rows = reservationRows(items, drafts);
	const totals = unitsTotals(rows, delivered.used, contracted);
	const changedRows = rows.filter((row) => row.changed);
	const excess = Math.max(0, -totals.free);
	const canSave =
		changedRows.length > 0 && excess === 0 && rows.every((row) => !row.problem);

	const controls = {
		changed: changedRows.length,
		free: totals.free,
		saving,
		canSave,
		failed: failure?.kind === "generic",
		onDiscard: editing.discard,
		onSave: () => {
			if (!canSave || saving) return;
			editing.save(changedRows, items);
		},
	};
	const barVisible = changedRows.length > 0;
	const listProps = {
		rows,
		touched,
		disabled: saving,
		onType: editing.type,
		onBlur: editing.blur,
	};

	return (
		<Frame>
			<ReservationAlert excess={excess} failure={failure} />
			<UnitFigures contracted={contracted} totals={totals} />
			{items.length === 0 ? (
				<StateBlock
					icon={Building}
					title="Nenhuma obra em andamento"
					description={
						delivered.projects > 0
							? deliveredLine(delivered.projects, delivered.used)
							: undefined
					}
				/>
			) : (
				<>
					{desktop ? (
						<DesktopReservationList
							{...listProps}
							footer={barVisible && <DesktopSaveFooter {...controls} />}
						/>
					) : (
						<PhoneReservationList {...listProps} />
					)}
					{delivered.projects > 0 && (
						<LockLine>
							{deliveredLine(delivered.projects, delivered.used)}
						</LockLine>
					)}
					{!desktop && barVisible && <PhoneSaveBar {...controls} />}
				</>
			)}
		</Frame>
	);
}
