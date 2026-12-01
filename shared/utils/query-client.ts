import { IResponse } from '@/shared/types/index';
import { AppError, isAppError, getErrorDisplayMessage, errorConfig } from '@/shared/utils/errors';
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

// Register custom metadata types for full Type Safety
declare module '@tanstack/react-query' {
	interface Register {
		defaultError: Error | AppError;
		mutationMeta: {
			showSuccessToast?: boolean;
			showErrorToast?: boolean;
			successMessage?: string;
		};
		queryMeta: {
			showErrorToast?: boolean;
		};
	}
}

function isSessionExpiredError(error: unknown): boolean {
	return isAppError(error) && (error.message === 'SESSION_EXPIRED' || error.code === 'SESSION_EXPIRED');
}

export const createQueryClient = () => {
	return new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 1000 * 60 * 5,
				refetchOnWindowFocus: false,
				refetchOnReconnect: false,

				retry: (failureCount, error) => {
					if (isAppError(error) && [401, 403, 429].includes(error.status)) {
						return false;
					}

					return failureCount < 2;
				},

				retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
			},
		},

		queryCache: new QueryCache({
			onError: (error, query) => {
				if (query.meta?.showErrorToast === false) return;

				if (isSessionExpiredError(error)) {
					return;
				}

				if (isAppError(error)) {
					const displayMessage = getErrorDisplayMessage(error);
					toast.error(displayMessage);
				}
			},
		}),

		mutationCache: new MutationCache({
			onSuccess: (data, variables, context, mutation) => {
				if (mutation.meta?.showSuccessToast === false) return;

				const res = data as IResponse<unknown>;

				const customMessage = mutation.meta?.successMessage;
				if (customMessage || res?.message) {
					toast.success(customMessage || res.message || '');
				}
			},
			onError: (error, variables, context, mutation) => {
				if (mutation.meta?.showErrorToast === false) return;

				console.error('Mutation global error:', error);

				if (isSessionExpiredError(error)) {
					return;
				}

				if (isAppError(error)) {
					const displayMessage = getErrorDisplayMessage(error);
					toast.error(displayMessage);
				} else {
					const fallbackMessage = errorConfig.enableDevelopmentDetails
						? (error instanceof Error ? error.message : 'An unexpected error occurred')
						: 'An unexpected error occurred';
					toast.error(fallbackMessage);
				}
			},
		}),
	});
};