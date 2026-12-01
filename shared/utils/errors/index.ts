export {
	AppError,
	isAppError,
	isOperationalError,
	type ErrorCategory,
	type IAppErrorOptions,
} from './app-error';

export {
	normalizeError,
	getDisplayMessage,
	shouldLogError,
	sanitizeErrorForLogging,
	createNormalizedError,
	type NormalizedError,
} from './error-normalizer';

export {
	errorConfig,
	getErrorConfig,
	updateErrorConfig,
	isDevelopmentEnvironment,
	type ErrorConfig,
} from './error-config';

export {
	errorLogger,
	logError,
} from './error-logger';

export {
	handleError,
	handleErrorAsync,
	getErrorDisplayMessage,
	isErrorSafeForDisplay,
	createErrorBoundaryError,
	type ErrorHandlerResult,
} from './error-handler';