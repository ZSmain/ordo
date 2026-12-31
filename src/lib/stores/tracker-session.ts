import { startTimerAction, stopTimerAction } from '#lib/db/actions.js';
import {
	activitiesCollection,
	activityCategoriesCollection,
	categoriesCollection,
	sessionsCollection
} from '#lib/db/collections.js';
import type { StartedSessionDto, StoppedSessionDto } from '#lib/tracker/dtos.js';
import { eq, queryOnce } from '@tanstack/db';
import { toast } from 'svelte-sonner';
import { restoreTimerFromDatabase, timerStore, type TimerState } from './timer';

type TrackerSessionInput = {
	activityId: number;
	activityName: string;
	categoryName: string;
};

type RedirectLike = {
	status: number;
	location: string;
};

export type ToggleSessionResult =
	| { kind: 'started'; session: StartedSessionDto }
	| { kind: 'stopped'; session: StoppedSessionDto }
	| null;

let latestOperationId = 0;
let mutationChain: Promise<unknown> = Promise.resolve();

function isRedirect(error: unknown): error is RedirectLike {
	return !!error && typeof error === 'object' && 'status' in error && 'location' in error;
}

function nextOperationId() {
	latestOperationId += 1;
	return latestOperationId;
}

function isCurrentOperation(operationId: number) {
	return latestOperationId === operationId;
}

function snapshotTimerState(): TimerState {
	return { ...timerStore.current };
}

function queueMutation<T>(task: () => Promise<T>): Promise<T> {
	const result = mutationChain.catch(() => undefined).then(task);
	mutationChain = result.catch(() => undefined);
	return result;
}

function isSameTimerState(nextState: TimerState) {
	return (
		timerStore.current.isActive === nextState.isActive &&
		timerStore.current.sessionId === nextState.sessionId &&
		timerStore.current.activityId === nextState.activityId &&
		timerStore.current.notes === nextState.notes
	);
}

function representativeCategoryName(activityId: number): string {
	const categoryIds = activityCategoriesCollection.toArray
		.filter((link) => link.activityId === activityId)
		.map((link) => link.categoryId);
	const names = categoryIds
		.map((id) => categoriesCollection.get(id)?.name)
		.filter((name): name is string => Boolean(name))
		.sort((a, b) => a.localeCompare(b));
	return names[0] ?? 'Uncategorized';
}

async function findActiveSessionRow() {
	return queryOnce((q) =>
		q
			.from({ session: sessionsCollection })
			.where(({ session }) => eq(session.isActive, true))
			.findOne()
	);
}

async function resolveSessionIdForStop(previousState: TimerState) {
	if (previousState.sessionId && previousState.sessionId > 0) {
		return previousState.sessionId;
	}

	if (!previousState.activityId) {
		return null;
	}

	const loaded = sessionsCollection.toArray.find(
		(session) => session.isActive && session.activityId === previousState.activityId
	);
	if (loaded && loaded.id > 0) return loaded.id;

	const activeSession = await findActiveSessionRow();
	if (!activeSession || activeSession.activityId !== previousState.activityId) {
		return null;
	}

	return activeSession.id;
}

async function reconcile() {
	await mutationChain.catch(() => undefined);

	try {
		const activeSession = await findActiveSessionRow();

		if (activeSession) {
			const activity = activitiesCollection.get(activeSession.activityId);
			const nextState = restoreTimerFromDatabase({
				session: {
					id: activeSession.id,
					activityId: activeSession.activityId,
					startedAt: activeSession.startedAt,
					isActive: activeSession.isActive,
					notes: activeSession.notes
				},
				activity: {
					id: activeSession.activityId,
					name: activity?.name ?? '',
					icon: activity?.icon ?? ''
				},
				category: { name: representativeCategoryName(activeSession.activityId) }
			});

			if (!isSameTimerState(nextState)) {
				timerStore.set(nextState);
			}

			return;
		}

		if (timerStore.current.isActive) {
			timerStore.stopTimer();
		}
	} catch (error) {
		console.error('Failed to sync timer:', error);
	}
}

async function start(input: TrackerSessionInput): Promise<StartedSessionDto | null> {
	const operationId = nextOperationId();
	const previousState = snapshotTimerState();

	timerStore.startTimer(input.categoryName, input.activityName, input.activityId, -1);

	return queueMutation(async () => {
		try {
			const transaction = startTimerAction({ activityId: input.activityId });
			await transaction.when('settled');

			const started = sessionsCollection.toArray.find(
				(session) => session.isActive && session.activityId === input.activityId
			);
			if (!started) throw new Error('Started session did not sync back');

			if (isCurrentOperation(operationId)) {
				timerStore.updateSessionId(started.id);
			}

			return {
				id: started.id,
				activityId: started.activityId,
				startedAt: started.startedAt,
				isActive: started.isActive
			} satisfies StartedSessionDto;
		} catch (error) {
			if (isRedirect(error)) {
				throw error;
			}

			console.error('Failed to start timer session:', error);

			if (isCurrentOperation(operationId)) {
				timerStore.set(previousState);
				toast.error('Failed to start timer. Please check your connection and try again.');
			}

			return null;
		}
	});
}

async function stop(): Promise<StoppedSessionDto | null> {
	const operationId = nextOperationId();
	const previousState = snapshotTimerState();

	timerStore.stopTimer();

	if (!previousState.isActive) {
		return null;
	}

	return queueMutation(async () => {
		const sessionId = await resolveSessionIdForStop(previousState);

		if (!sessionId || sessionId <= 0) {
			return null;
		}

		try {
			const transaction = stopTimerAction({ sessionId });
			await transaction.when('settled');

			const stopped = sessionsCollection.get(sessionId);
			if (!stopped) throw new Error('Stopped session did not sync back');

			return {
				id: stopped.id,
				activityId: stopped.activityId,
				startedAt: stopped.startedAt,
				stoppedAt: stopped.stoppedAt,
				duration: stopped.duration,
				notes: stopped.notes,
				isActive: stopped.isActive
			} satisfies StoppedSessionDto;
		} catch (error) {
			if (isRedirect(error)) {
				throw error;
			}

			console.error('Failed to stop timer session:', error);

			if (isCurrentOperation(operationId)) {
				timerStore.set(previousState);
				toast.error('Failed to stop timer. Please try again.');
			}

			return null;
		}
	});
}

async function toggle(input: TrackerSessionInput): Promise<ToggleSessionResult> {
	if (timerStore.current.isActive && timerStore.current.activityId === input.activityId) {
		const session = await stop();
		return session ? { kind: 'stopped', session } : null;
	}

	const session = await start(input);
	return session ? { kind: 'started', session } : null;
}

export const trackerSessionController = {
	reconcile,
	start,
	stop,
	toggle
};
