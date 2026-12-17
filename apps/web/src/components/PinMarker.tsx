const OUTLINE = "var(--pin-outline)";

interface PinMarkerProps {
	number?: number | undefined;
	color: string;
	size: number;
	done?: boolean | undefined;
	selected?: boolean;
}

export function PinMarker({
	number,
	color,
	size,
	done = false,
	selected = false,
}: PinMarkerProps) {
	const name = number === undefined ? "Pin novo" : `Pin ${number}`;
	return (
		<svg
			viewBox="0 0 24 24"
			width={size}
			height={size}
			overflow="visible"
			role="img"
			aria-label={`${name}${done ? ", concluído" : ""}${selected ? ", selecionado" : ""}`}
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
			{done && (
				<path
					d="m8.5 10 2.5 2.5 4.5-5"
					fill="none"
					stroke={color}
					strokeWidth="2.2"
					strokeLinecap="round"
					strokeLinejoin="round"
				/>
			)}
			{!done && number === undefined && (
				<circle cx="12" cy="10" r="3" fill="#ffffff" />
			)}
			{!done && number !== undefined && (
				<text
					x="12"
					y="13.9"
					textAnchor="middle"
					fontSize="11"
					fontWeight="700"
					fill="#ffffff"
				>
					{number}
				</text>
			)}
		</svg>
	);
}
