import { getSchemaPath, type ResponseObject } from "@nestjs/swagger";
import {
	PROBLEM_JSON,
	problemDetails,
} from "../../common/problems/problem-details";
import { ProblemDetailsDto } from "../../common/problems/problem-details.dto";

export function problemResponse(
	description: string,
	status: number,
	examples: Record<string, { code?: string; detail: string }>,
	instance: string,
): ResponseObject {
	return {
		description,
		content: {
			[PROBLEM_JSON]: {
				schema: { $ref: getSchemaPath(ProblemDetailsDto) },
				examples: Object.fromEntries(
					Object.entries(examples).map(([name, { code, detail }]) => [
						name,
						{
							summary: code ?? name,
							value: problemDetails({ status, code, detail, instance }),
						},
					]),
				),
			},
		},
	};
}

export const tooManyAttempts = (instance: string) =>
	problemResponse(
		"More than 5 attempts in the same minute, per IP. `X-Retry-After` holds the seconds left.",
		429,
		{ rateLimited: { detail: "Too many requests. Please try again later." } },
		instance,
	);
