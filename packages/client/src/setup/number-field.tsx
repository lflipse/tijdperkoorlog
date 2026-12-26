import { useEffect, useState } from "react";

type NumberFieldProps = {
	readonly label: string;
	readonly value: number;
	readonly baseValue: number;
	readonly range: { readonly min: number; readonly max: number; readonly step: number };
	/** Receives undefined when the field is cleared. */
	readonly onChange: (value: number | undefined) => void;
};

/** Keeps unfinished or invalid input to itself and only reports values within the range. */
export function NumberField({ label, value, baseValue, range, onChange }: NumberFieldProps) {
	const [text, setText] = useState(String(value));
	useEffect(() => setText(String(value)), [value]);

	const parsed = Number(text);
	const isWhole = range.step !== 1 || Number.isInteger(parsed);
	const isValid = text !== "" && parsed >= range.min && parsed <= range.max && isWhole;

	const edit = (next: string) => {
		setText(next);

		const number = Number(next);
		if (next === "" || number < range.min || number > range.max) return;
		if (range.step === 1 && !Number.isInteger(number)) return;

		onChange(number === baseValue ? undefined : number);
	};

	const finish = () => {
		if (isValid) return;
		if (text === "") onChange(undefined);
		setText(String(text === "" ? baseValue : value));
	};

	return (
		<input
			type="number"
			aria-label={label}
			aria-invalid={!isValid}
			className={value === baseValue ? "number" : "number changed"}
			min={range.min}
			max={range.max}
			step={range.step === 1 ? 1 : "any"}
			value={text}
			title={value === baseValue ? undefined : String(baseValue)}
			onChange={(event) => edit(event.target.value)}
			onBlur={finish}
		/>
	);
}
