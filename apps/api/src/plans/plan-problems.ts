import {
	DISCIPLINE_NOT_APPLIED,
	DISCIPLINE_NOT_FOUND,
	DISCIPLINE_WITHOUT_PLAN,
	LOCATION_NOT_FOUND,
	PLAN_LOCATION_INVALID,
	PLAN_NOT_FOUND,
} from "@bluprint/shared";
import { ProblemException } from "../common/problems/problem.exception";

export const planNotFound = () =>
	new ProblemException({
		status: 404,
		code: PLAN_NOT_FOUND,
		detail: "The plan does not exist in this project.",
	});

export const locationNotFound = () =>
	new ProblemException({
		status: 404,
		code: LOCATION_NOT_FOUND,
		detail: "The location does not exist in this project.",
	});

export const disciplineNotFound = () =>
	new ProblemException({
		status: 400,
		code: DISCIPLINE_NOT_FOUND,
		detail: "The discipline does not exist in this project.",
	});

export const disciplineWithoutPlan = () =>
	new ProblemException({
		status: 409,
		code: DISCIPLINE_WITHOUT_PLAN,
		detail:
			"The discipline has no plan of its own: its pins go on the General plan.",
	});

export const planLocationInvalid = (locationIds: string[]) =>
	new ProblemException({
		status: 400,
		code: PLAN_LOCATION_INVALID,
		detail:
			"Only a unit, a floor or a common area of this project gets a plan, never a tower.",
		ids: locationIds,
	});

export const disciplineNotApplied = (locationIds: string[]) =>
	new ProblemException({
		status: 409,
		code: DISCIPLINE_NOT_APPLIED,
		detail: "The discipline is turned off at some locations of the request.",
		ids: locationIds,
	});
