type Fields = Readonly<Record<string, string | number | boolean | undefined>>;

function write(level: "info" | "error", message: string, fields: Fields): void {
	console[level](JSON.stringify({ time: new Date().toISOString(), level, message, ...fields }));
}

export const log = {
	info: (message: string, fields: Fields = {}) => write("info", message, fields),
	error: (message: string, error: unknown, fields: Fields = {}) =>
		write("error", message, {
			...fields,
			error: error instanceof Error ? (error.stack ?? error.message) : String(error),
		}),
};
