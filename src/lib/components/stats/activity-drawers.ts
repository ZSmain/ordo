import type { ActivitySummaryDto } from '#lib/tracker/dtos.js';
import { createContext } from 'svelte';

export type DrawerActivity = ActivitySummaryDto;

export const [getActivityDrawers, setActivityDrawers] = createContext<{
	openStatistics: (activity: DrawerActivity) => void;
	openSessions: (activity: DrawerActivity) => void;
}>();
