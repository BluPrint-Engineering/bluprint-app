import type { EffectiveRole, Person } from "@bluprint/shared";
import { useRouteContext } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddPeopleDialog, useAddPeople } from "@/features/team";
import { useRefreshPeople } from "../../useRefreshPeople";

export function PersonAddProject({
	userId,
	name,
	role,
	image,
}: Pick<Person, "userId" | "name" | "image"> & { role: EffectiveRole }) {
	const { session } = useRouteContext({ from: "/_authenticated" });
	const add = useAddPeople("person");
	const refresh = useRefreshPeople();
	return (
		<div>
			<Button
				ref={add.opener}
				type="button"
				variant="outline"
				onClick={add.show}
			>
				<Plus className="size-5" aria-hidden="true" />
				Pôr em outra obra
			</Button>
			{add.open && (
				<AddPeopleDialog
					source={{ kind: "person", person: { userId, name, role, image } }}
					viewerId={session.user.id}
					restored={add.restored}
					onClose={() => {
						add.hide();
						refresh();
					}}
					returnFocus={() => add.opener.current}
				/>
			)}
		</div>
	);
}
