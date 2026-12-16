import type { PlanMarker } from "./geometry";

const OUTLINE = "var(--pin-outline)";

interface PlanMarkerPinProps {
	marker: PlanMarker;
	size: number;
	selected: boolean;
}

export function PlanMarkerPin({ marker, size, selected }: PlanMarkerPinProps) {
	const { color, done, number } = marker;
	return (
		<svg
			viewBox="0 0 24 24"
			width={size}
			height={size}
			overflow="visible"
			role="img"
			aria-label={`Pin ${number}${done ? ", concluído" : ""}${selected ? ", selecionado" : ""}`}
		>
			{selected && (
				<circle
					cx="12"
					cy="10"
					r="11.5"
					fill="none"
					stroke="var(--primary)"
					strokeWidth="2.5"
					data-testid="pin-ring"
				/>
			)}
			<path
				d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"
				fill={done ? "#ffffff" : color}
				stroke={done ? color : OUTLINE}
				strokeWidth="1.5"
				strokeLinejoin="round"
			/>
			{done ? (
				<path
					d="m8.5 10 2.5 2.5 4.5-5"
					fill="none"
					stroke={color}
					strokeWidth="2.2"
					strokeLinecap="round"
					strokeLinejoin="round"
				/>
			) : (
				<text
					x="12"
					y="13.9"
					textAnchor="middle"
					fontSize="11"
					fontWeight="700"
					fill="#ffffff"
					stroke={OUTLINE}
					strokeWidth="1.2"
					paintOrder="stroke"
				>
					{number}
				</text>
			)}
		</svg>
	);
}
