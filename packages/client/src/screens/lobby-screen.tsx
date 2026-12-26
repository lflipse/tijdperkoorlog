import { type BalanceChange, balanceChanges } from "@tijdperk/sim/balance";
import { useState } from "react";
import { t } from "../i18n/language.ts";
import type { OnlineMatch } from "../match/online-match.ts";

type LobbyScreenProps = {
	readonly match: OnlineMatch;
	readonly opponentJoined: boolean;
	readonly onLeave: () => void;
};

export function LobbyScreen({ match, opponentJoined, onLeave }: LobbyScreenProps) {
	const isHost = match.side === 0;
	return (
		<div className="panel">
			<h1>{t("lobby.title")}</h1>
			{isHost ? (
				<HostInvite code={match.code} opponentJoined={opponentJoined} />
			) : (
				<GuestRules match={match} />
			)}
			<button type="button" className="btn" onClick={onLeave}>
				{t("lobby.cancel")}
			</button>
		</div>
	);
}

function HostInvite({
	code,
	opponentJoined,
}: {
	readonly code: string;
	readonly opponentJoined: boolean;
}) {
	return (
		<>
			<h2>{t("online.code")}</h2>
			<p>{t("lobby.shareCode")}</p>
			<div className="code">{code}</div>
			<p className="small" role="status">
				{t(opponentJoined ? "lobby.opponentJoined" : "lobby.waiting")}
			</p>
		</>
	);
}

function GuestRules({ match }: { readonly match: OnlineMatch }) {
	const [isReady, setReady] = useState(false);
	const { balance, presetName } = match;
	const changes = balanceChanges(balance).map(describeChange);

	const start = () => {
		setReady(true);
		match.ready();
	};

	return (
		<>
			<p>{t("lobby.rules")}</p>
			<h2>{presetName || t(`rules.${balance.base}`)}</h2>
			<p className="small">{t(`rules.${balance.base}.about`)}</p>
			{changes.length === 0 ? (
				<p className="small">{t("lobby.noChanges")}</p>
			) : (
				<ul className="changes">
					{changes.map((change) => (
						<li key={change}>{change}</li>
					))}
				</ul>
			)}
			<button type="button" className="btn main" disabled={isReady} onClick={start}>
				{t("lobby.ready")}
			</button>
		</>
	);
}

function describeChange(change: BalanceChange): string {
	const values = `${change.from} → ${change.to}`;
	if (change.group === "knobs") return `${t(`knob.${change.key}`)}: ${values}`;
	const name = change.group === "units" ? t(`unit.${change.key}`) : t(`turret.${change.key}`);
	return `${name}, ${t(`stat.${change.stat}`)}: ${values}`;
}
