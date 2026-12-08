import type { ProjectManager } from "@bluprint/shared";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { ManagerPicker } from "./ManagerPicker";
import { managerName } from "./managerName";

interface ManagerFilterProps {
	managers: ProjectManager[] | undefined;
	value: string | undefined;
	onSelect: (choice: string) => void;
}

export function ManagerFilter({
	managers,
	value,
	onSelect,
}: ManagerFilterProps) {
	const [open, setOpen] = useState(false);
	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button variant="outline" size="sm" className="gap-1.5">
					<span className="text-muted-foreground">Gerente:</span>{" "}
					{value ? managerName(value, managers) : "Todos"}
					<ChevronDown aria-hidden="true" className="text-muted-foreground" />
				</Button>
			</PopoverTrigger>
			<PopoverContent aria-label="Gerente" className="w-66">
				<ManagerPicker
					size="sm"
					managers={managers}
					value={value}
					onSelect={(choice) => {
						setOpen(false);
						onSelect(choice);
					}}
				/>
			</PopoverContent>
		</Popover>
	);
}
