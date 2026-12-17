import {
	type CanActivate,
	type ExecutionContext,
	Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { ProblemException } from "../../common/problems/problem.exception";
import type { Env } from "../../lib/env";

/** Better Auth's own login CSRF check (formCsrfMiddleware) runs only on its routes, never on a server call such as signUpEmail. */
@Injectable()
export class SameOriginGuard implements CanActivate {
	private readonly appOrigin: string;

	constructor(config: ConfigService<Env, true>) {
		this.appOrigin = new URL(config.get("CORS_ORIGIN", { infer: true })).origin;
	}

	canActivate(context: ExecutionContext): boolean {
		const request = context.switchToHttp().getRequest<Request>();
		const origin = request.get("origin");
		const crossSite = request.get("sec-fetch-site") === "cross-site";
		if (crossSite || (origin !== undefined && origin !== this.appOrigin)) {
			throw new ProblemException({
				status: 403,
				code: "INVALID_ORIGIN",
				detail: "The request came from another site than the app's.",
			});
		}
		return true;
	}
}
