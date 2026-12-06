// Hex equivalents of the stock shadcn neutral chart tokens (--chart-1..5)
// defined in src/routes/layout.css. Category colors are stored as plain
// hex in the DB (see the color validation in lib/api/data.remote.ts), so
// the selectable palette mirrors the chart tokens by value.
export const CATEGORY_COLORS = [
	{ hex: '#D4D4D4', name: 'chart-1' },
	{ hex: '#737373', name: 'chart-2' },
	{ hex: '#525252', name: 'chart-3' },
	{ hex: '#404040', name: 'chart-4' },
	{ hex: '#262626', name: 'chart-5' }
] as const;

export const DEFAULT_CATEGORY_COLOR = '#525252';

export const UNCATEGORIZED_CATEGORY_COLOR = '#737373';
