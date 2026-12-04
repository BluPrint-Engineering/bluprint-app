import { DISCIPLINE_NAME_TAKEN } from "@bluprint/shared";
import { ProblemException } from "../common/problems/problem.exception";

// A structure request carries several disciplines, so its name refusal says which one; POST .../disciplines sends one and leaves the id out.
export function namingRefusedDiscipline(error: unknown, disciplineId: string) {
	return error instanceof ProblemException &&
		error.problem.code === DISCIPLINE_NAME_TAKEN
		? new ProblemException({ ...error.problem, disciplineId })
		: error;
}

export function refuseNamedDiscipline(disciplineId: string) {
	return (error: unknown): never => {
		throw namingRefusedDiscipline(error, disciplineId);
	};
}
