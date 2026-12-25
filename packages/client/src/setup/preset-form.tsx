import { t } from "../i18n/language.ts";

type PresetFormProps = {
	readonly name: string;
	readonly isSaved: boolean;
	readonly onRename: (name: string) => void;
	readonly onSave: () => void;
	readonly onDelete: () => void;
};

export function PresetForm({ name, isSaved, onRename, onSave, onDelete }: PresetFormProps) {
	return (
		<section>
			<h2>{t("setup.savePreset")}</h2>
			<form
				className="row"
				onSubmit={(event) => {
					event.preventDefault();
					onSave();
				}}
			>
				<input
					type="text"
					className="name"
					aria-label={t("setup.name")}
					placeholder={t("setup.name")}
					maxLength={40}
					required
					value={name}
					onChange={(event) => onRename(event.target.value)}
				/>
				<button type="submit" className="btn">
					{t("setup.save")}
				</button>
				{isSaved && (
					<button type="button" className="btn" onClick={onDelete}>
						{t("setup.delete")}
					</button>
				)}
			</form>
		</section>
	);
}
