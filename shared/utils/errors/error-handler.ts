import { AppError } from './app-error';
import { createNormalizedError, getDisplayMessage } from './error-normalizer';
import { errorConfig } from './error-config';
import { logError } from './error-logger';

export interface ErrorHandlerResult {
	error: AppError;
	displayMessage: string;
	shouldShowToast: boolean;
	shouldLog: boolean;
}

export function handleError(
	error: unknown,
	options: {
		showToast?: boolean;
		logContext?: Record<string, unknown>;
		fallbackMessage?: string;
	} = {}
): ErrorHandlerResult {
	const isDev = errorConfig.enableDevelopmentDetails;
	const normalized = createNormalizedError(error, isDev);

	if (normalized.shouldLog) {
		logError(normalized.error, options.logContext);
	}

	const displayMessage = options.fallbackMessage || normalized.displayMessage;

	return {
		error: normalized.error,
		displayMessage,
		shouldShowToast: options.showToast ?? true,
		shouldLog: normalized.shouldLog,
	};
}

export function handleErrorAsync(
	error: unknown,
	options: {
		showToast?: boolean;
		logContext?: Record<string, unknown>;
		fallbackMessage?: string;
	} = {}
): Promise<ErrorHandlerResult> {
	return Promise.resolve(handleError(error, options));
}

export function getErrorDisplayMessage(error: AppError): string {
	return getDisplayMessage(error, errorConfig.enableDevelopmentDetails);
}

export function isErrorSafeForDisplay(error: AppError): boolean {
	if (error.category === 'VALIDATION_ERROR') return true;
	if (error.category === 'NETWORK_ERROR') return true;
	if (error.category === 'AUTH_ERROR' && error.isOperational) return true;
	if (error.category === 'BUSINESS_ERROR' && error.isOperational) return true;
	if (error.status >= 400 && error.status < 500 && error.isOperational) return true;
	return false;
}

export function createErrorBoundaryError(error: Error, errorInfo?: React.ErrorInfo): AppError {
	const message = errorInfo
		? `${error.message}\nComponent Stack: ${errorInfo.componentStack}`
		: error.message;

	return new AppError({
		message,
		status: 500,
		category: 'INTERNAL_ERROR',
		code: 'REACT_ERROR_BOUNDARY',
		originalError: error,
		isOperational: false,
		context: 'react_render_error',
	});
}