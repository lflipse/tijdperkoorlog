type ChoiceProps<T extends string | number> = {
	readonly label: string;
	readonly options: readonly { readonly value: T; readonly label: string }[];
	readonly value: T;
	readonly onChange: (value: T) => void;
};

/** A row of buttons of which one is selected. */
export function Choice<T extends string | number>({ label, options, value, onChange }: ChoiceProps<T>) {
	return (
		<fieldset className="row">
			<legend className="visually-hidden">{label}</legend>
			{options.map((option) => (
				<button
					type="button"
					key={option.value}
					className={option.value === value ? "btn selected" : "btn"}
					aria-pressed={option.value === value}
					onClick={() => onChange(option.value)}
				>
					{option.label}
				</button>
			))}
		</fieldset>
	);
}
