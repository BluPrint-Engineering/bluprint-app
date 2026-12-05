import { ChevronDown } from "lucide-react";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ruleFieldId } from "../../draft/wizardDraftValidation";
import { SELECT } from "../fieldStyles";

const MENU_ITEM = "min-h-(--tap-min) py-0 pr-10 pl-3 text-base";

interface TowerOption {
	key: string;
	name: string;
}

function towersSummary(chosen: TowerOption[], all: boolean): string {
	if (all) return "Todas as torres";
	const [first, ...rest] = chosen;
	if (first === undefined) return "Nenhuma torre";
	const last = rest.at(-1);
	if (last === undefined) return first.name;
	return `${[first, ...rest.slice(0, -1)].map(({ name }) => name).join(", ")} e ${last.name}`;
}

export function RuleTowersMenu({
	ruleKey,
	number,
	towers,
	chosen,
	invalid,
	describedBy,
	onChange,
}: {
	ruleKey: string;
	number: number;
	towers: TowerOption[];
	chosen: string[];
	invalid: boolean;
	describedBy: string | undefined;
	onChange: (towers: string[]) => void;
}) {
	const picked = towers.filter(({ key }) => chosen.includes(key));
	const all = towers.length > 0 && picked.length === towers.length;
	const toggle = (key: string) =>
		onChange(
			towers
				.filter((tower) =>
					tower.key === key
						? !chosen.includes(key)
						: chosen.includes(tower.key),
				)
				.map((tower) => tower.key),
		);
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button
					type="button"
					id={ruleFieldId(ruleKey, "towers")}
					aria-label={`Torres da regra ${number}`}
					aria-invalid={invalid}
					aria-describedby={describedBy}
					className={`${SELECT} flex items-center justify-between gap-(--space-2) text-left aria-invalid:border-destructive`}
				>
					<span className="min-w-0 truncate">{towersSummary(picked, all)}</span>
					<ChevronDown
						className="size-5 shrink-0 text-muted-foreground"
						aria-hidden="true"
					/>
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent aria-label={`Torres da regra ${number}`}>
				<DropdownMenuCheckboxItem
					className={MENU_ITEM}
					checked={all}
					onSelect={(event) => event.preventDefault()}
					onCheckedChange={(checked) =>
						onChange(checked ? towers.map(({ key }) => key) : [])
					}
				>
					Todas as torres
				</DropdownMenuCheckboxItem>
				{towers.map((tower) => (
					<DropdownMenuCheckboxItem
						key={tower.key}
						className={MENU_ITEM}
						checked={chosen.includes(tower.key)}
						onSelect={(event) => event.preventDefault()}
						onCheckedChange={() => toggle(tower.key)}
					>
						{tower.name}
					</DropdownMenuCheckboxItem>
				))}
				<p className="px-3 py-2 text-sm text-pretty text-muted-foreground">
					Uma torre criada depois não entra nesta regra.
				</p>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
