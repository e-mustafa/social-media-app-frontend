import { describe, it, expect, beforeEach } from 'vitest';
import {
	AppError,
	isAppError,
	normalizeError,
	getDisplayMessage,
	shouldLogError,
	sanitizeErrorForLogging,
	createNormalizedError,
	getErrorConfig,
	updateErrorConfig,
	isDevelopmentEnvironment,
	handleError,
	handleErrorAsync,
	getErrorDisplayMessage,
	isErrorSafeForDisplay,
	createErrorBoundaryError,
	errorLogger,
} from '@/shared/utils/errors';

describe('AppError', () => {
	it('should create an AppError with all properties', () => {
		const originalError = new Error('Original error');
		const error = new AppError({
			message: 'Test error',
			status: 400,
			category: 'VALIDATION_ERROR',
			code: 'TEST_CODE',
			errors: { body: { field: 'error' } },
			context: 'test_context',
			retryAfter: 60,
			originalError,
			isOperational: true,
		});

		expect(error.message).toBe('Test error');
		expect(error.status).toBe(400);
		expect(error.category).toBe('VALIDATION_ERROR');
		expect(error.code).toBe('TEST_CODE');
		expect(error.errors).toEqual({ body: { field: 'error' } });
		expect(error.context).toBe('test_context');
		expect(error.retryAfter).toBe(60);
		expect(error.originalError).toBe(originalError);
		expect(error.isOperational).toBe(true);
		expect(error.timestamp).toBeDefined();
		expect(error.stack).toContain('Original error');
	});

	it('should create an AppError with defaults', () => {
		const error = new AppError({ message: 'Simple error' });

		expect(error.message).toBe('Simple error');
		expect(error.status).toBe(500);
		expect(error.category).toBe('UNKNOWN_ERROR');
		expect(error.isOperational).toBe(true);
	});

	it('should identify AppError instances', () => {
		const error = new AppError({ message: 'Test' });
		expect(isAppError(error)).toBe(true);
		expect(isAppError(new Error('Test'))).toBe(false);
		expect(isAppError(null)).toBe(false);
	});

	it('should identify operational errors', () => {
		const operationalError = new AppError({ message: 'Test', isOperational: true });
		const nonOperationalError = new AppError({ message: 'Test', isOperational: false });

		expect(isAppError(operationalError) && operationalError.isOperational).toBe(true);
		expect(isAppError(nonOperationalError) && nonOperationalError.isOperational).toBe(false);
	});
});

describe('normalizeError', () => {
	it('should return AppError as-is', () => {
		const error = new AppError({ message: 'Test', category: 'AUTH_ERROR' });
		expect(normalizeError(error)).toBe(error);
	});

	it('should normalize network errors', () => {
		const networkError = new TypeError('Failed to fetch');
		const normalized = normalizeError(networkError);

		expect(normalized.category).toBe('NETWORK_ERROR');
		expect(normalized.code).toBe('NETWORK_ERROR');
		expect(normalized.status).toBe(0);
		expect(normalized.isOperational).toBe(true);
	});

	it('should normalize AbortError', () => {
		const abortError = new DOMException('Aborted', 'AbortError');
		const normalized = normalizeError(abortError);

		expect(normalized.category).toBe('NETWORK_ERROR');
		expect(normalized.code).toBe('REQUEST_ABORTED');
		expect(normalized.isOperational).toBe(true);
	});

	it('should normalize timeout errors', () => {
		const timeoutError = new Error('Request timed out');
		const normalized = normalizeError(timeoutError);

		expect(normalized.category).toBe('NETWORK_ERROR');
		expect(normalized.code).toBe('TIMEOUT');
		expect(normalized.status).toBe(408);
	});

	it('should normalize unknown errors', () => {
		const unknownError = new Error('Something went wrong');
		const normalized = normalizeError(unknownError);

		expect(normalized.category).toBe('UNKNOWN_ERROR');
		expect(normalized.status).toBe(500);
		expect(normalized.isOperational).toBe(false);
	});

	it('should normalize non-Error values', () => {
		const normalized = normalizeError('string error');

		expect(normalized.category).toBe('UNKNOWN_ERROR');
		expect(normalized.message).toBe('An unknown error occurred');
	});
});

describe('getDisplayMessage', () => {
	beforeEach(() => {
		updateErrorConfig({ enableDevelopmentDetails: false });
	});

	it('should return backend message for validation errors in production', () => {
		const error = new AppError({
			message: 'Validation failed',
			category: 'VALIDATION_ERROR',
			isOperational: true,
		});

		expect(getDisplayMessage(error, false)).toBe('Validation failed');
	});

	it('should return backend message for auth errors with safe code in production', () => {
		const error = new AppError({
			message: 'Invalid credentials',
			category: 'AUTH_ERROR',
			code: 'INVALID_CREDENTIALS',
			isOperational: true,
		});

		expect(getDisplayMessage(error, false)).toBe('Invalid credentials');
	});

	it('should return fallback for internal errors in production', () => {
		const error = new AppError({
			message: 'Database connection failed',
			category: 'INTERNAL_ERROR',
			isOperational: false,
		});

		expect(getDisplayMessage(error, false)).toBe('Something went wrong. Please try again later.');
	});

	it('should return detailed message in development', () => {
		const originalError = new Error('Original stack trace');
		const error = new AppError({
			message: 'Internal error',
			category: 'INTERNAL_ERROR',
			originalError,
			isOperational: false,
		});

		const devMessage = getDisplayMessage(error, true);
		expect(devMessage).toContain('[DEV]');
		expect(devMessage).toContain('Internal error');
		expect(devMessage).toContain('Original stack trace');
	});
});

describe('shouldLogError', () => {
	beforeEach(() => {
		updateErrorConfig({ enableDevelopmentDetails: false });
	});

	it('should log internal errors in production', () => {
		const error = new AppError({
			message: 'Internal error',
			category: 'INTERNAL_ERROR',
			isOperational: false,
		});

		const result = shouldLogError(error, false);
		expect(result.shouldLog).toBe(true);
		expect(result.level).toBe('error');
	});

	it('should not log operational 4xx errors in production', () => {
		const error = new AppError({
			message: 'Validation failed',
			status: 400,
			category: 'VALIDATION_ERROR',
			isOperational: true,
		});

		const result = shouldLogError(error, false);
		expect(result.shouldLog).toBe(false);
	});

	it('should log network errors in production', () => {
		const error = new AppError({
			message: 'Network error',
			status: 0,
			category: 'NETWORK_ERROR',
			isOperational: true,
		});

		const result = shouldLogError(error, false);
		expect(result.shouldLog).toBe(true);
		expect(result.level).toBe('warn');
	});

	it('should log all errors in development', () => {
		const error = new AppError({
			message: 'Validation failed',
			status: 400,
			category: 'VALIDATION_ERROR',
			isOperational: true,
		});

		const result = shouldLogError(error, true);
		expect(result.shouldLog).toBe(true);
		expect(result.level).toBe('warn');
	});
});

describe('sanitizeErrorForLogging', () => {
	it('should sanitize error details', () => {
		const error = new AppError({
			message: 'Test error',
			status: 400,
			category: 'VALIDATION_ERROR',
			code: 'TEST_CODE',
			errors: { body: { password: 'secret123', email: 'test@test.com' } },
			context: 'test_context',
			retryAfter: 60,
			isOperational: true,
		});

		const sanitized = sanitizeErrorForLogging(error);

		expect(sanitized.message).toBe('Test error');
		expect(sanitized.status).toBe(400);
		expect(sanitized.category).toBe('VALIDATION_ERROR');
		expect(sanitized.code).toBe('TEST_CODE');
		expect(sanitized.context).toBe('test_context');
		expect(sanitized.retryAfter).toBe(60);
		expect(sanitized.isOperational).toBe(true);
		expect(sanitized.errors).toEqual({ body: { password: '[REDACTED]', email: '[REDACTED]' } });
		expect(sanitized.stack).toBeUndefined();
	});
});

describe('createNormalizedError', () => {
	beforeEach(() => {
		updateErrorConfig({ enableDevelopmentDetails: false });
	});

	it('should create normalized error with display message', () => {
		const error = new AppError({
			message: 'Validation failed',
			status: 400,
			category: 'VALIDATION_ERROR',
			isOperational: true,
		});

		const result = createNormalizedError(error, false);

		expect(result.error).toBe(error);
		expect(result.displayMessage).toBe('Validation failed');
		expect(result.shouldLog).toBe(false);
		expect(result.logLevel).toBe('info');
	});
});

describe('errorConfig', () => {
	it('should return default config', () => {
		const config = getErrorConfig();
		expect(config.enableDevelopmentDetails).toBeDefined();
		expect(config.enableErrorLogging).toBe(true);
		expect(config.fallbackMessages).toBeDefined();
		expect(config.safeErrorCodes).toContain('INVALID_CREDENTIALS');
	});

	it('should update config', () => {
		updateErrorConfig({ enableErrorLogging: false });
		const config = getErrorConfig();
		expect(config.enableErrorLogging).toBe(false);

		updateErrorConfig({ enableErrorLogging: true });
	});

	it('should detect development environment', () => {
		const isDev = isDevelopmentEnvironment();
		expect(typeof isDev).toBe('boolean');
	});
});

describe('errorLogger', () => {
	beforeEach(() => {
		errorLogger.clearLogs();
		updateErrorConfig({ enableErrorLogging: true, logLevel: 'debug' });
	});

	it('should log errors', () => {
		const error = new AppError({ message: 'Test error', category: 'INTERNAL_ERROR' });
		errorLogger.error('Test log', error);

		const logs = errorLogger.getLogs();
		expect(logs.length).toBe(1);
		expect(logs[0].level).toBe('error');
		expect(logs[0].message).toBe('Test log');
		expect(logs[0].error).toBeDefined();
	});

	it('should not log when disabled', () => {
		updateErrorConfig({ enableErrorLogging: false });
		const error = new AppError({ message: 'Test error' });
		errorLogger.error('Test log', error);

		const logs = errorLogger.getLogs();
		expect(logs.length).toBe(0);

		updateErrorConfig({ enableErrorLogging: true });
	});

	it('should respect log level', () => {
		updateErrorConfig({ logLevel: 'error' });
		errorLogger.warn('Warning message');
		errorLogger.info('Info message');

		const logs = errorLogger.getLogs();
		expect(logs.length).toBe(0);

		updateErrorConfig({ logLevel: 'debug' });
	});
});

describe('handleError', () => {
	beforeEach(() => {
		updateErrorConfig({ enableDevelopmentDetails: false });
	});

	it('should handle AppError', () => {
		const error = new AppError({
			message: 'Validation failed',
			category: 'VALIDATION_ERROR',
			isOperational: true,
		});

		const result = handleError(error, { showToast: true });

		expect(result.error).toBe(error);
		expect(result.displayMessage).toBe('Validation failed');
		expect(result.shouldShowToast).toBe(true);
	});

	it('should handle unknown errors', () => {
		const result = handleError(new Error('Unknown error'), { fallbackMessage: 'Custom fallback' });

		expect(result.error.category).toBe('UNKNOWN_ERROR');
		expect(result.displayMessage).toBe('Custom fallback');
	});
});

describe('handleErrorAsync', () => {
	it('should resolve with handleError result', async () => {
		const error = new AppError({ message: 'Test' });
		const result = await handleErrorAsync(error);

		expect(result.error).toBe(error);
	});
});

describe('getErrorDisplayMessage', () => {
	it('should delegate to getDisplayMessage', () => {
		const error = new AppError({ message: 'Test', category: 'VALIDATION_ERROR' });
		expect(getErrorDisplayMessage(error)).toBe('Test');
	});
});

describe('isErrorSafeForDisplay', () => {
	it('should return true for validation errors', () => {
		const error = new AppError({ message: 'Test', category: 'VALIDATION_ERROR' });
		expect(isErrorSafeForDisplay(error)).toBe(true);
	});

	it('should return true for network errors', () => {
		const error = new AppError({ message: 'Test', category: 'NETWORK_ERROR' });
		expect(isErrorSafeForDisplay(error)).toBe(true);
	});

	it('should return true for operational auth errors', () => {
		const error = new AppError({ message: 'Test', category: 'AUTH_ERROR', isOperational: true });
		expect(isErrorSafeForDisplay(error)).toBe(true);
	});

	it('should return false for internal errors', () => {
		const error = new AppError({ message: 'Test', category: 'INTERNAL_ERROR', isOperational: false });
		expect(isErrorSafeForDisplay(error)).toBe(false);
	});
});

describe('createErrorBoundaryError', () => {
	it('should create error boundary error with component stack', () => {
		const error = new Error('Render error');
		const errorInfo: React.ErrorInfo = { componentStack: 'at Component (file.tsx:10)' };

		const appError = createErrorBoundaryError(error, errorInfo);

		expect(appError.message).toContain('Render error');
		expect(appError.message).toContain('Component Stack:');
		expect(appError.category).toBe('INTERNAL_ERROR');
		expect(appError.code).toBe('REACT_ERROR_BOUNDARY');
		expect(appError.context).toBe('react_render_error');
		expect(appError.isOperational).toBe(false);
	});

	it('should create error boundary error without component stack', () => {
		const error = new Error('Render error');

		const appError = createErrorBoundaryError(error);

		expect(appError.message).toBe('Render error');
		expect(appError.message).not.toContain('Component Stack:');
	});
});