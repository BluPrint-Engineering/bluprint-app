import {
	ProjectHomeSkeleton,
	ProjectStructure,
	STRUCTURE_LOCKED,
} from "../../structure";
import { ProjectScreen } from "../components/ProjectScreen";

export function ProjectPage({ projectId }: { projectId: string }) {
	return (
		<ProjectScreen
			projectId={projectId}
			section="home"
			loading={<ProjectHomeSkeleton />}
			lockLine={(project) =>
				project.status === "delivered" ? STRUCTURE_LOCKED : undefined
			}
		>
			{(project) => <ProjectStructure project={project} />}
		</ProjectScreen>
	);
}
