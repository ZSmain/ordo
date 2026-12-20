import { getSessionsForDate } from '#lib/api/daily.remote.js';
import {
	getActivityStatistics,
	getActivityStats,
	getCategoryStats,
	getOverviewStats
} from '#lib/api/stats.remote.js';

export const sessionViews = [
	getSessionsForDate,
	getActivityStatistics,
	getActivityStats,
	getCategoryStats,
	getOverviewStats
];
