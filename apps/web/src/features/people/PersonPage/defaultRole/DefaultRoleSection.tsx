import { type EffectiveRole, effectiveRoles } from "@bluprint/shared";
import { useId } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SectionHeading } from "../../components/SectionHeading";
import { ROLE_LABELS } from "../../peopleText";

const HELP =
	"O papel padrão só preenche o papel quando a pessoa entra numa obra.\nAs obras em que ela já está não mudam.";

function isEffectiveRole(value: string): value is EffectiveRole {
	return (effectiveRoles as readonly string[]).includes(value);
}

export function DefaultRoleSection({
	role,
	onChange,
}: {
	role: EffectiveRole;
	onChange: (role: EffectiveRole) => void;
}) {
	const headingId = useId();
	return (
		<section aria-labelledby={headingId} className="grid gap-(--space-3)">
			<SectionHeading id={headingId} title="Papel padrão" help={HELP} />
			<ToggleGroup
				type="single"
				value={role}
				onValueChange={(next) => {
					if (isEffectiveRole(next) && next !== role) onChange(next);
				}}
				aria-labelledby={headingId}
				className="w-full"
			>
				{effectiveRoles.map((each) => (
					<ToggleGroupItem key={each} value={each} className="flex-1">
						{ROLE_LABELS[each]}
					</ToggleGroupItem>
				))}
			</ToggleGroup>
		</section>
	);
}
