import { useState } from "react";
import { t } from "../i18n/language.ts";

type OnlineScreenProps = {
	readonly isBusy: boolean;
	readonly error: string | null;
	readonly onHost: () => void;
	readonly onJoin: (code: string) => void;
	readonly onBack: () => void;
};

export function OnlineScreen({ isBusy, error, onHost, onJoin, onBack }: OnlineScreenProps) {
	const [code, setCode] = useState("");
	return (
		<div className="panel">
			<h1>{t("menu.online")}</h1>
			<section>
				<h2>{t("online.hostTitle")}</h2>
				<p>{t("online.host.about")}</p>
				<button type="button" className="btn main" disabled={isBusy} onClick={onHost}>
					{t("online.host")}
				</button>
			</section>
			<section>
				<h2>{t("online.joinTitle")}</h2>
				<p>{t("online.join.about")}</p>
				<form
					className="row"
					onSubmit={(event) => {
						event.preventDefault();
						onJoin(code.trim().toUpperCase());
					}}
				>
					<input
						type="text"
						className="code-input"
						maxLength={4}
						placeholder="CODE"
						aria-label={t("online.code")}
						autoComplete="off"
						value={code}
						onChange={(event) => setCode(event.target.value)}
					/>
					<button type="submit" className="btn main" disabled={isBusy}>
						{t("online.join")}
					</button>
				</form>
				<p className="small" role="status">
					{isBusy ? t("online.connecting") : error}
				</p>
			</section>
			<button type="button" className="btn" disabled={isBusy} onClick={onBack}>
				{t("setup.back")}
			</button>
		</div>
	);
}
