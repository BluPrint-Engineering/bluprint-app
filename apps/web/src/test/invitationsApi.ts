import {
	type CreateInvitations,
	createInvitationsSchema,
	type DefaultRole,
	INVITATION_NOT_CANCELLED,
	INVITATION_NOT_FOUND,
	type Invitation,
	type InvitationResult,
	type TeamAdditionProject,
} from "@bluprint/shared";
import { json, problem } from "@/test/renderApp";
import type { Reply } from "@/test/structureApi/tree";
import { CASA_MOINHOS, RESIDENCIAL_AURORA } from "@/test/teamAdditionsApi";

const DAY_MS = 24 * 60 * 60 * 1000;
const INVITATIONS = "/api/invitations";
const ORGANIZATION_LIST = "/api/organization/invitations";
const PROJECT_LIST = /^\/api\/projects\/([^/]+)\/invitations$/;
const ACTION = /^\/api\/invitations\/([^/]+)\/(resend|cancel|undo-cancel)$/;

let nextId = 1;
const invitationId = () =>
	`0190b000-0000-7000-8000-${String(nextId++).padStart(12, "0")}`;

export function pendingInvitation({
	email,
	role = "assistant",
	project = CASA_MOINHOS,
	daysLeft = 7,
	sent = true,
	canManage = true,
}: {
	email: string;
	role?: DefaultRole;
	project?: TeamAdditionProject | null;
	daysLeft?: number;
	sent?: boolean;
	canManage?: boolean;
}): Invitation {
	return {
		id: invitationId(),
		email,
		role,
		status: "pending",
		projects:
			project && role !== "admin"
				? [{ projectId: project.id, name: project.name, role }]
				: [],
		expiresAt: new Date(Date.now() + daysLeft * DAY_MS).toISOString(),
		sent,
		canManage,
	};
}

const ACTIONS = ["resend", "cancel", "undo-cancel"] as const;

export type InvitationAction = (typeof ACTIONS)[number];

export interface InvitationCall {
	action: InvitationAction;
	id: string;
}

export function invitationsServer({
	invitations = [],
	members = [],
	unsent = [],
	projects = [CASA_MOINHOS, RESIDENCIAL_AURORA],
	create,
	act,
}: {
	invitations?: readonly Invitation[];
	members?: readonly string[];
	unsent?: readonly string[];
	projects?: readonly TeamAdditionProject[];
	create?: (write: CreateInvitations, attempt: number) => Reply | undefined;
	act?: (call: InvitationCall, attempt: number) => Reply | undefined;
} = {}) {
	let current = [...invitations];
	const pending = () => current.filter(({ status }) => status === "pending");
	const writes: CreateInvitations[] = [];
	const calls: InvitationCall[] = [];
	const reads: string[] = [];
	let offline = false;

	function invite(
		{ email, role }: CreateInvitations["invitations"][number],
		projectIds: readonly string[],
	): InvitationResult {
		if (members.includes(email)) {
			return {
				email,
				outcome: "already_member",
				invitationId: null,
				sent: false,
			};
		}
		const merged = pending().find((each) => each.email === email);
		const onProjects = role === "admin" ? [] : projectIds;
		const sent = !unsent.includes(email);
		const invitation: Invitation = {
			...pendingInvitation({ email, sent }),
			...(merged && { id: merged.id }),
			role,
			projects: onProjects.map((projectId) => ({
				projectId,
				name: projects.find(({ id }) => id === projectId)?.name ?? projectId,
				role: role === "manager" ? "manager" : "assistant",
			})),
		};
		current = [invitation, ...current.filter(({ id }) => id !== merged?.id)];
		return {
			email,
			outcome: merged ? "merged" : "invited",
			invitationId: invitation.id,
			sent,
		};
	}

	function update(id: string, change: Partial<Invitation>) {
		current = current.map((each) =>
			each.id === id ? { ...each, ...change } : each,
		);
		return current.find((each) => each.id === id);
	}

	function perform({ action, id }: InvitationCall): Reply {
		const found = current.find((each) => each.id === id);
		if (action === "undo-cancel") {
			if (found?.status !== "cancelled") {
				return problem(409, INVITATION_NOT_CANCELLED);
			}
			return json(update(id, { status: "pending" }));
		}
		if (found?.status !== "pending") return problem(404, INVITATION_NOT_FOUND);
		if (action === "cancel") return json(update(id, { status: "cancelled" }));
		return json(
			update(id, {
				expiresAt: new Date(Date.now() + 7 * DAY_MS).toISOString(),
				sent: true,
			}),
		);
	}

	function list(projectId: string) {
		reads.push(projectId);
		if (offline) return Promise.reject(new TypeError("Failed to fetch"));
		const onProject = pending().flatMap((each) => {
			const project = each.projects.find((p) => p.projectId === projectId);
			return project ? [{ ...each, projects: [project] }] : [];
		});
		return json({ invitations: onProject });
	}

	const handler = (url: URL, init?: RequestInit): Reply | undefined => {
		const method = init?.method ?? "GET";
		if (url.pathname === ORGANIZATION_LIST && method === "GET") {
			reads.push("organization");
			if (offline) return Promise.reject(new TypeError("Failed to fetch"));
			return json({ invitations: pending() });
		}
		const listed = PROJECT_LIST.exec(url.pathname);
		if (listed?.[1] && method === "GET") return list(listed[1]);
		if (url.pathname === INVITATIONS && method === "POST") {
			const write = createInvitationsSchema.parse(
				JSON.parse(String(init?.body)),
			);
			writes.push(write);
			return (
				create?.(write, writes.length) ??
				json({
					results: write.invitations.map((each) =>
						invite(each, write.projectIds),
					),
				})
			);
		}
		const [, id, named] = ACTION.exec(url.pathname) ?? [];
		const action = ACTIONS.find((each) => each === named);
		if (!id || !action || method !== "POST") return undefined;
		const call = { action, id };
		calls.push(call);
		return act?.(call, calls.length) ?? perform(call);
	};

	return {
		handler,
		writes,
		calls,
		reads,
		forget: (id: string) => {
			current = current.filter((each) => each.id !== id);
		},
		update,
		goOffline: () => {
			offline = true;
		},
	};
}
