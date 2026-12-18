import { z } from "zod";

export const PERSON_NAME_MIN_LENGTH = 3;
export const PERSON_NAME_MAX_LENGTH = 120;

export const personNameSchema = z
	.string()
	.trim()
	.min(PERSON_NAME_MIN_LENGTH)
	.max(PERSON_NAME_MAX_LENGTH);
