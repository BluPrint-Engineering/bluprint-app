import type { ProjectManager } from "@bluprint/shared";
import { ArrowLeft } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { ManagerPicker } from "./ManagerPicker";

interface ManagerSheetViewProps {
	titleRef: Ref<HTMLHeadingElement>;
	managers: ProjectManager[] | undefined;
	value: string | undefined;
	onSelect: (choice: string) => void;
	onBack: () => void;
}

export function ManagerSheetView({
	titleRef,
	managers,
	value,
	onSelect,
	onBack,
}: ManagerSheetViewProps) {
	return (
		<>
			<DrawerHeader
				className="pl-(--space-2)"
				leading={
					<Button
						variant="ghost"
						size="icon"
						aria-label="Voltar aos filtros"
						onClick={onBack}
					>
						<ArrowLeft aria-hidden="true" className="size-5" />
					</Button>
				}
			>
				<DrawerTitle ref={titleRef} tabIndex={-1} className="outline-none">
					Gerente
				</DrawerTitle>
			</DrawerHeader>
			<ManagerPicker
				size="md"
				managers={managers}
				value={value}
				onSelect={onSelect}
			/>
		</>
	);
}
