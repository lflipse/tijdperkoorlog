import { opponentOf, type Side } from "@tijdperk/sim/constants";
import type { MatchSummary } from "@tijdperk/sim/summary";
import { type PointerEvent, useState } from "react";
import { t, useLanguage } from "../i18n/language.ts";

type PlayerSummary = MatchSummary["players"][number];

const WIDTH = 350;
const HEIGHT = 140;
const PLOT = { left: 34, right: 344, top: 8, bottom: 120 } as const;
const ARMY_TICKS = [0, 10, 100, 1000, 10_000, 100_000, 1_000_000, 10_000_000];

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

/** The part of the wealth of both players that is yours, per sample. */
function wealthShares(you: PlayerSummary, opponent: PlayerSummary): number[] {
	return you.wealth.map((mine, index) => {
		const total = mine + (opponent.wealth[index] ?? 0);
		return total === 0 ? 0.5 : mine / total;
	});
}

type MatchSummaryViewProps = { readonly summary: MatchSummary; readonly side: Side };

/** Totals of a finished match, who was ahead and how both armies grew. */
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
			<WealthChart
				shares={wealthShares(you, opponent)}
				sampleSeconds={summary.sampleSeconds}
				language={language}
			/>
			<ArmyChart
				you={you.army}
				opponent={opponent.army}
				sampleSeconds={summary.sampleSeconds}
				format={format}
			/>
		</section>
	);
}

type WealthChartProps = {
	readonly shares: readonly number[];
	readonly sampleSeconds: number;
	readonly language: string;
};

function WealthChart({ shares, sampleSeconds, language }: WealthChartProps) {
	const format = (share: number) => share.toLocaleString(language, { style: "percent" });
	return (
		<>
			<SummaryChart
				title={t("stats.wealthShare")}
				series={[{ name: "you", label: t("stats.you"), values: shares }]}
				ticks={[0, 0.5, 1].map((value) => ({ value, label: format(value) }))}
				heightOf={(share) => share}
				sampleSeconds={sampleSeconds}
				format={format}
			/>
			<p className="small">{t("stats.wealthHint")}</p>
		</>
	);
}

type ArmyChartProps = {
	readonly you: readonly number[];
	readonly opponent: readonly number[];
	readonly sampleSeconds: number;
	readonly format: (value: number) => string;
};

function ArmyChart({ you, opponent, sampleSeconds, format }: ArmyChartProps) {
	const highest = Math.max(...you, ...opponent);
	if (highest === 0) return null;

	const ticks = ARMY_TICKS.filter((tick) => tick <= highest);
	return (
		<SummaryChart
			title={t("stats.army")}
			series={[
				{ name: "you", label: t("stats.you"), values: you },
				{ name: "opponent", label: t("stats.opponent"), values: opponent },
			]}
			ticks={ticks.map((value) => ({ value, label: compact(value) }))}
			// Prices grow about 300 times during a match, so only a logarithmic scale shows every age.
			heightOf={(value) => Math.log1p(value) / Math.log1p(highest)}
			sampleSeconds={sampleSeconds}
			format={format}
		/>
	);
}

/** Places samples in the plot; `heightOf` turns a value into a fraction of the plot height. */
function chartScale(last: number, heightOf: (value: number) => number) {
	const width = PLOT.right - PLOT.left;
	const height = PLOT.bottom - PLOT.top;

	return {
		x: (index: number) => PLOT.left + (index / last) * width,
		y: (value: number) => PLOT.bottom - heightOf(value) * height,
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
	readonly values: readonly number[];
};
type Tick = { readonly value: number; readonly label: string };

type SummaryChartProps = {
	readonly title: string;
	readonly series: readonly Series[];
	readonly ticks: readonly Tick[];
	readonly heightOf: (value: number) => number;
	readonly sampleSeconds: number;
	readonly format: (value: number) => string;
};

/** Lines over the time of a match, with the values of the moment under the pointer. */
function SummaryChart(props: SummaryChartProps) {
	const { title, series, ticks, heightOf, sampleSeconds, format } = props;
	const [hovered, setHovered] = useState<number | null>(null);
	const last = (series[0]?.values.length ?? 0) - 1;
	if (last < 1) return null;

	const scale = chartScale(last, heightOf);
	const follow = (event: PointerEvent<SVGSVGElement>) => setHovered(scale.indexAt(event));
	// Drawn last, your own line stays on top.
	const lines = series.toReversed();

	return (
		<figure className="summary-chart">
			<figcaption>
				<strong>{title}</strong>
				{hovered !== null && ` ${clock(hovered * sampleSeconds)}`}
				<span className="legend">
					{series.map(({ name, label, values }) => (
						<span key={name} className={name}>
							{label}
							{hovered !== null && <b>{format(values[hovered] ?? 0)}</b>}
						</span>
					))}
				</span>
			</figcaption>
			<svg
				viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
				role="img"
				aria-label={title}
				onPointerMove={follow}
				onPointerDown={follow}
				onPointerLeave={() => setHovered(null)}
			>
				<ChartAxes scale={scale} ticks={ticks} seconds={last * sampleSeconds} />
				{hovered !== null && <Crosshair x={scale.x(hovered)} />}
				{lines.map(({ name, values }) => (
					<polyline key={name} className={name} points={linePoints(values, scale)} />
				))}
				{hovered !== null &&
					lines.map(({ name, values }) => (
						<circle
							key={name}
							className={name}
							cx={scale.x(hovered)}
							cy={scale.y(values[hovered] ?? 0)}
							r="4"
						/>
					))}
			</svg>
		</figure>
	);
}

function linePoints(values: readonly number[], { x, y }: ChartScale): string {
	return values.map((value, index) => `${x(index)},${y(value)}`).join(" ");
}

type ChartAxesProps = {
	readonly scale: ChartScale;
	readonly ticks: readonly Tick[];
	readonly seconds: number;
};

function ChartAxes({ scale: { y }, ticks, seconds }: ChartAxesProps) {
	return (
		<>
			{ticks.map(({ value, label }) => (
				<g key={value}>
					<line className="grid" x1={PLOT.left} x2={PLOT.right} y1={y(value)} y2={y(value)} />
					<text x={PLOT.left - 5} y={y(value) + 4} textAnchor="end">
						{label}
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
