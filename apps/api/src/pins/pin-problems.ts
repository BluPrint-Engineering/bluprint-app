import {
	DISCIPLINE_NOT_APPLIED,
	DISCIPLINE_NOT_FOUND,
	PIN_CONTRACTOR_INVALID,
	PIN_DISCIPLINE_MISMATCH,
	PIN_DISCIPLINE_REQUIRED,
	PIN_ID_TAKEN,
	PIN_MOVE_INVALID,
	PIN_NOT_FOUND,
	PIN_PHOTO_ID_TAKEN,
	PIN_PHOTO_LAST,
	PIN_PHOTO_LIMIT_REACHED,
	PIN_PHOTO_NOT_FOUND,
	PIN_PHOTO_NOT_ROTATABLE,
	PIN_PLAN_SUPERSEDED,
	PIN_ROOM_INVALID,
	PIN_ROOM_REQUIRED,
	PLAN_NOT_FOUND,
} from "@bluprint/shared";
import { ProblemException } from "../common/problems/problem.exception";

const problems = {
	[PLAN_NOT_FOUND]: [404, "The plan does not exist in this project."],
	[PIN_NOT_FOUND]: [404, "The pin does not exist in this project."],
	[PIN_MOVE_INVALID]: [
		409,
		"The pin can move only to the General plan or a plan of its discipline, at the same location.",
	],
	[PIN_ID_TAKEN]: [409, "The pin id is already taken."],
	[PIN_PHOTO_ID_TAKEN]: [409, "A photo id is already taken."],
	[PIN_PHOTO_NOT_FOUND]: [404, "The photo does not exist on this pin."],
	[PIN_PHOTO_LIMIT_REACHED]: [409, "A pin has at most three photos."],
	[PIN_PHOTO_LAST]: [409, "The last photo of a pin cannot be deleted."],
	[PIN_PHOTO_NOT_ROTATABLE]: [
		409,
		"Only a baseline JPEG with no EXIF orientation can be turned without re-encoding it.",
	],
	[PIN_PLAN_SUPERSEDED]: [409, "A previous revision cannot receive new pins."],
	[PIN_DISCIPLINE_REQUIRED]: [
		400,
		"Choose a specific discipline on the General plan.",
	],
	[PIN_DISCIPLINE_MISMATCH]: [
		400,
		"The pin must use the discipline of this plan.",
	],
	[DISCIPLINE_NOT_FOUND]: [
		400,
		"The discipline does not exist in this project.",
	],
	[DISCIPLINE_NOT_APPLIED]: [
		409,
		"The discipline does not apply at the plan's location.",
	],
	[PIN_ROOM_REQUIRED]: [400, "Choose a room at the plan's location."],
	[PIN_ROOM_INVALID]: [
		400,
		"The selected room does not belong to the plan's location.",
	],
	[PIN_CONTRACTOR_INVALID]: [
		409,
		"The contractor must be active and serve the pin's discipline in this project.",
	],
} as const;

export function pinProblem(code: keyof typeof problems) {
	const [status, detail] = problems[code];

	return new ProblemException({ status, code, detail });
}
