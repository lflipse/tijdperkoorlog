import { opponentOf, type Side } from "@tijdperk/sim/constants";
import type { MatchSummary } from "@tijdperk/sim/summary";
import { type PointerEvent, useState } from "react";
import { t, useLanguage } from "../i18n/language.ts";

type PlayerSummary = MatchSummary["players"][number];

const WIDTH = 350;
const HEIGHT = 140;
const PLOT = { left: 34, right: 344, top: 8, bottom: 120 } as const;
const TICKS = [0, 10, 100, 1000, 10_000, 100_000, 1_000_000, 10_000_000];

function clock(seconds: number): string {
	const whole = Math.round(seconds);
	return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function compact(value: number): string {
	if (value >= 1e6) return `${value / 1e6}M`;
	return value >= 1000 ? `${value / 1000}K` : String(value);
}

const peak = ({ army }: PlayerSummary) =>
	army.reduce((highest, value) => Math.max(highest, value), 0);

type MatchSummaryViewProps = { readonly summary: MatchSummary; readonly side: Side };

/** Totals of a finished match and how both armies grew. */
export function MatchSummaryView({ summary, side }: MatchSummaryViewProps) {
	const language = useLanguage();
	const format = (value: number) => value.toLocaleString(language);
	const you = summary.players[side];
	const opponent = summary.players[opponentOf(side)];

	const rows = [
		{ label: t("stats.kills"), value: ({ kills }: PlayerSummary) => kills },
		{ label: t("stats.goldEarned"), value: ({ goldEarned }: PlayerSummary) => goldEarned },
		{ label: t("stats.peakArmy"), value: peak },
	];

	return (
		<section>
			<p>{t("stats.duration", { time: clock(summary.seconds) })}</p>
			<table className="stats">
				<thead>
					<tr>
						<td />
						<th scope="col">{t("stats.you")}</th>
						<th scope="col">{t("stats.opponent")}</th>
					</tr>
				</thead>
				<tbody>
					{rows.map(({ label, value }) => (
						<tr key={label}>
							<th scope="row">{label}</th>
							<td>{format(value(you))}</td>
							<td>{format(value(opponent))}</td>
						</tr>
					))}
				</tbody>
			</table>
			<ArmyChart
				you={you.army}
				opponent={opponent.army}
				sampleSeconds={summary.sampleSeconds}
				format={format}
			/>
		</section>
	);
}

type ArmyChartProps = {
	readonly you: readonly number[];
	readonly opponent: readonly number[];
	readonly sampleSeconds: number;
	readonly format: (value: number) => string;
};

/** Prices grow about 300 times during a match, so only a logarithmic scale shows every age. */
function chartScale(last: number, highest: number) {
	const width = PLOT.right - PLOT.left;
	const height = PLOT.bottom - PLOT.top;

	return {
		x: (index: number) => PLOT.left + (index / last) * width,
		y: (value: number) => PLOT.bottom - (Math.log1p(value) / Math.log1p(highest)) * height,
		/** The sample closest to a pointer above the chart. */
		indexAt: ({ clientX, currentTarget }: PointerEvent<SVGSVGElement>) => {
			const box = currentTarget.getBoundingClientRect();
			const chartX = ((clientX - box.left) / box.width) * WIDTH;
			const position = (chartX - PLOT.left) / width;
			return Math.round(Math.max(0, Math.min(1, position)) * last);
		},
	};
}

type ChartScale = ReturnType<typeof chartScale>;
type Series = {
	readonly name: "you" | "opponent";
	readonly label: string;
	readonly army: readonly number[];
};

function ArmyChart({ you, opponent, sampleSeconds, format }: ArmyChartProps) {
	const [hovered, setHovered] = useState<number | null>(null);
	const last = you.length - 1;
	const highest = Math.max(...you, ...opponent);
	if (last < 1 || highest === 0) return null;

	const scale = chartScale(last, highest);
	const follow = (event: PointerEvent<SVGSVGElement>) => setHovered(scale.indexAt(event));
	const series: readonly Series[] = [
		{ name: "opponent", label: t("stats.opponent"), army: opponent },
		{ name: "you", label: t("stats.you"), army: you },
	];

	return (
		<figure className="army-chart">
			<figcaption>
				<strong>{t("stats.army")}</strong>
				{hovered !== null && ` ${clock(hovered * sampleSeconds)}`}
				<span className="legend">
					{series.toReversed().map(({ name, label, army }) => (
						<span key={name} className={name}>
							{label}
							{hovered !== null && <b>{format(army[hovered] ?? 0)}</b>}
						</span>
					))}
				</span>
			</figcaption>
			<svg
				viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
				role="img"
				aria-label={t("stats.army")}
				onPointerMove={follow}
				onPointerDown={follow}
				onPointerLeave={() => setHovered(null)}
			>
				<ChartAxes scale={scale} highest={highest} seconds={last * sampleSeconds} />
				{hovered !== null && <Crosshair x={scale.x(hovered)} />}
				{series.map(({ name, army }) => (
					<polyline key={name} className={name} points={linePoints(army, scale)} />
				))}
				{hovered !== null &&
					series.map(({ name, army }) => (
						<circle
							key={name}
							className={name}
							cx={scale.x(hovered)}
							cy={scale.y(army[hovered] ?? 0)}
							r="4"
						/>
					))}
			</svg>
		</figure>
	);
}

function linePoints(army: readonly number[], { x, y }: ChartScale): string {
	return army.map((value, index) => `${x(index)},${y(value)}`).join(" ");
}

type ChartAxesProps = {
	readonly scale: ChartScale;
	readonly highest: number;
	readonly seconds: number;
};

function ChartAxes({ scale: { y }, highest, seconds }: ChartAxesProps) {
	return (
		<>
			{TICKS.filter((tick) => tick <= highest).map((tick) => (
				<g key={tick}>
					<line className="grid" x1={PLOT.left} x2={PLOT.right} y1={y(tick)} y2={y(tick)} />
					<text x={PLOT.left - 5} y={y(tick) + 4} textAnchor="end">
						{compact(tick)}
					</text>
				</g>
			))}
			<text x={PLOT.left} y={HEIGHT - 4}>
				0:00
			</text>
			<text x={PLOT.right} y={HEIGHT - 4} textAnchor="end">
				{clock(seconds)}
			</text>
		</>
	);
}

function Crosshair({ x }: { readonly x: number }) {
	return <line className="crosshair" x1={x} x2={x} y1={PLOT.top} y2={PLOT.bottom} />;
}
