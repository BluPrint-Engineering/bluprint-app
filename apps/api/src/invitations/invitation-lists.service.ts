import type { InvitationList } from "@bluprint/shared";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { ProjectsService } from "../projects/projects.service";
import { InvitationAccess } from "./invitation-access";
import { InvitationProjectsRepository } from "./invitation-projects.repository";
import { groupByInvitation, toInvitationView } from "./invitation-view";
import { InvitationsRepository } from "./invitations.repository";

@Injectable()
export class InvitationListsService {
	constructor(
		private readonly access: InvitationAccess,
		private readonly projectsService: ProjectsService,
		private readonly invitations: InvitationsRepository,
		private readonly projects: InvitationProjectsRepository,
	) {}

	async listOrganization(userId: string): Promise<InvitationList> {
		const caller = await this.access.caller(userId);
		if (!caller.isAdmin) throw new ForbiddenException();

		const rows = await this.invitations.listPending(caller.organizationId);
		const projects = groupByInvitation(
			await this.projects.liveRowsOf(rows.map(({ id }) => id)),
		);

		return {
			invitations: rows.map((row) =>
				toInvitationView(row, projects.get(row.id) ?? [], true),
			),
		};
	}

	async listProject(
		userId: string,
		projectId: string,
	): Promise<InvitationList> {
		const caller = await this.access.caller(userId);
		const { role, status } = await this.projectsService.findVisible(
			userId,
			projectId,
		);
		if (role === "assistant") throw new ForbiddenException();
		if (status === "delivered") return { invitations: [] };

		const rows = await this.invitations.listPendingOnProject(projectId);
		const onProject = new Map(
			(await this.projects.liveRowsOf(rows.map(({ id }) => id)))
				.filter((row) => row.projectId === projectId)
				.map((row) => [row.invitationId, row]),
		);

		return {
			invitations: rows.flatMap((row) => {
				const projectRow = onProject.get(row.id);
				if (!projectRow) return [];
				return [
					toInvitationView(
						row,
						[projectRow],
						caller.isAdmin || projectRow.invitedBy === userId,
					),
				];
			}),
		};
	}
}
