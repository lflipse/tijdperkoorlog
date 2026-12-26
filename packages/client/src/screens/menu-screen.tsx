import { t } from "../i18n/language.ts";

const DESTINATIONS = ["local", "online", "settings"] as const;
export type MenuDestination = (typeof DESTINATIONS)[number];

export function MenuScreen({
	onOpen,
}: {
	readonly onOpen: (destination: MenuDestination) => void;
}) {
	return (
		<div className="panel narrow">
			<h1>Tijdperkoorlog</h1>
			<nav className="menu">
				{DESTINATIONS.map((destination) => (
					<button
						type="button"
						key={destination}
						className={destination === "settings" ? "btn menu-item" : "btn main menu-item"}
						onClick={() => onOpen(destination)}
					>
						<span>
							{t(`menu.${destination}`)}
							<small>{t(`menu.${destination}.about`)}</small>
						</span>
					</button>
				))}
			</nav>
		</div>
	);
}
