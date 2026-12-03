export const CSV_HEADER = [
	'activity name',
	'time started',
	'time ended',
	'comment',
	'categories',
	'duration',
	'duration minutes'
] as const;

export type CsvRecord = {
	activityName: string;
	timeStarted: string;
	timeEnded: string;
	comment: string;
	categories: string;
	duration: string;
	durationMinutes: string;
};

function escapeCsvField(value: string): string {
	if (/[",\n\r]/.test(value)) {
		return `"${value.replace(/"/g, '""')}"`;
	}
	return value;
}

export function formatCsv(records: CsvRecord[]): string {
	const lines = [CSV_HEADER.join(',')];
	for (const record of records) {
		lines.push(
			[
				record.activityName,
				record.timeStarted,
				record.timeEnded,
				record.comment,
				record.categories,
				record.duration,
				record.durationMinutes
			]
				.map(escapeCsvField)
				.join(',')
		);
	}
	return lines.join('\n');
}

export function parseCsv(text: string): CsvRecord[] {
	const rows = parseCsvRows(text.replace(/^\uFEFF/, ''));
	if (rows.length === 0) return [];

	const header = rows[0].map((cell) => cell.trim().toLowerCase());
	const index = (name: string) => header.indexOf(name);

	const activityNameIdx = index('activity name');
	const timeStartedIdx = index('time started');
	const timeEndedIdx = index('time ended');
	const commentIdx = index('comment');
	const categoriesIdx = index('categories');
	const durationIdx = index('duration');
	const durationMinutesIdx = index('duration minutes');

	if (activityNameIdx === -1 || timeStartedIdx === -1 || timeEndedIdx === -1) {
		throw new Error(
			'Invalid CSV format. Expected columns: activity name, time started, time ended'
		);
	}

	const records: CsvRecord[] = [];
	for (let i = 1; i < rows.length; i++) {
		const row = rows[i];
		if (row.length === 1 && row[0].trim() === '') continue;
		const get = (idx: number) => (idx >= 0 && idx < row.length ? row[idx] : '');
		const activityName = get(activityNameIdx).trim();
		const timeStarted = get(timeStartedIdx).trim();
		const timeEnded = get(timeEndedIdx).trim();
		if (!activityName && !timeStarted && !timeEnded) continue;
		records.push({
			activityName,
			timeStarted,
			timeEnded,
			comment: get(commentIdx),
			categories: get(categoriesIdx),
			duration: get(durationIdx).trim(),
			durationMinutes: get(durationMinutesIdx).trim()
		});
	}
	return records;
}

function parseCsvRows(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let field = '';
	let inQuotes = false;

	for (let i = 0; i < text.length; i++) {
		const char = text[i];

		if (inQuotes) {
			if (char === '"') {
				if (text[i + 1] === '"') {
					field += '"';
					i++;
				} else {
					inQuotes = false;
				}
			} else {
				field += char;
			}
			continue;
		}

		if (char === '"') {
			inQuotes = true;
		} else if (char === ',') {
			row.push(field);
			field = '';
		} else if (char === '\n' || char === '\r') {
			if (char === '\r' && text[i + 1] === '\n') i++;
			row.push(field);
			rows.push(row);
			row = [];
			field = '';
		} else {
			field += char;
		}
	}

	if (field !== '' || row.length > 0) {
		row.push(field);
		rows.push(row);
	}

	return rows;
}

export function formatDateTime(date: Date): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function parseDateTime(value: string): Date | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	// Accept "YYYY-MM-DD HH:MM:SS" and ISO-like forms
	const match = trimmed.match(
		/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/
	);
	if (match) {
		const [, y, m, d, hh, mm, ss] = match;
		const date = new Date(
			Number(y),
			Number(m) - 1,
			Number(d),
			Number(hh),
			Number(mm),
			Number(ss ?? '0')
		);
		if (!Number.isNaN(date.getTime())) return date;
	}
	const fallback = new Date(trimmed);
	return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function formatDurationHMS(totalSeconds: number): string {
	const safe = Math.max(0, Math.floor(totalSeconds));
	const hours = Math.floor(safe / 3600);
	const minutes = Math.floor((safe % 3600) / 60);
	const seconds = safe % 60;
	return `${hours}:${minutes}:${seconds}`;
}


export function parseCategories(value: string): string[] {
	return value
		.split(',')
		.map((c) => c.trim())
		.filter(Boolean);
}
