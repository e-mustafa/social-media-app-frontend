import { AppError, isAppError } from './app-error';

export interface NormalizedError {
	error: AppError;
	displayMessage: string;
	shouldLog: boolean;
	logLevel: 'error' | 'warn' | 'info';
}

const SAFE_ERROR_CODES = new Set([
	'VALIDATION_ERROR',
	'INVALID_CREDENTIALS',
	'USER_NOT_FOUND',
	'USER_ALREADY_EXISTS',
	'EMAIL_ALREADY_VERIFIED',
	'INVALID_OTP',
	'OTP_EXPIRED',
	'OTP_STILL_VALID',
	'MAX_OTP_ATTEMPTS',
	'MAX_OTP_REACHED',
	'PASSWORD_MISMATCH',
	'WEAK_PASSWORD',
	'USERNAME_TAKEN',
	'EMAIL_TAKEN',
	'ACCOUNT_NOT_VERIFIED',
	'SESSION_EXPIRED',
	'INVALID_REFRESH_TOKEN',
	'REFRESH_TOKEN_REVOKED',
	'USER_LOGGED_OUT_ALL',
	'FORBIDDEN',
	'NOT_FOUND',
	'CONFLICT',
	'RATE_LIMITED',
	'TOO_MANY_REQUESTS',
	'FILE_TOO_LARGE',
	'INVALID_FILE_TYPE',
	'UPLOAD_FAILED',
	'QUOTA_EXCEEDED',
]);

function isSafeErrorCode(code?: string): boolean {
	if (!code) return false;
	return SAFE_ERROR_CODES.has(code.toUpperCase());
}

function isSafeStatusCode(status: number): boolean {
	return status >= 400 && status < 500;
}

export function normalizeError(error: unknown): AppError {
	if (isAppError(error)) {
		return error;
	}

	if (error instanceof TypeError && error.message.includes('fetch')) {
		return new AppError({
			message: 'Network error. Please check your internet connection.',
			status: 0,
			category: 'NETWORK_ERROR',
			code: 'NETWORK_ERROR',
			originalError: error,
			isOperational: true,
		});
	}

	if (error instanceof DOMException && error.name === 'AbortError') {
		return new AppError({
			message: 'Request was cancelled',
			status: 0,
			category: 'NETWORK_ERROR',
			code: 'REQUEST_ABORTED',
			originalError: error,
			isOperational: true,
		});
	}

	if (error instanceof Error) {
		const message = error.message;
		const lowerMessage = message.toLowerCase();

		if (lowerMessage.includes('network') || lowerMessage.includes('fetch') || lowerMessage.includes('connection')) {
			return new AppError({
				message: 'Network error. Please check your internet connection.',
				status: 0,
				category: 'NETWORK_ERROR',
				code: 'NETWORK_ERROR',
				originalError: error,
				isOperational: true,
			});
		}

		if (lowerMessage.includes('timeout') || lowerMessage.includes('timed out')) {
			return new AppError({
				message: 'Request timed out. Please try again.',
				status: 408,
				category: 'NETWORK_ERROR',
				code: 'TIMEOUT',
				originalError: error,
				isOperational: true,
			});
		}

		return new AppError({
			message,
			status: 500,
			category: 'UNKNOWN_ERROR',
			originalError: error,
			isOperational: false,
		});
	}

	return new AppError({
		message: 'An unknown error occurred',
		status: 500,
		category: 'UNKNOWN_ERROR',
		originalError: error,
		isOperational: false,
	});
}

export function getDisplayMessage(error: AppError, isDevelopment: boolean): string {
	if (isDevelopment) {
		if (error.category === 'INTERNAL_ERROR' && error.originalError instanceof Error) {
			return `[DEV] ${error.message}\nOriginal: ${error.originalError.message}`;
		}
		return error.message;
	}

	if (error.category === 'VALIDATION_ERROR') {
		return error.message;
	}

	if (error.category === 'AUTH_ERROR' || error.category === 'BUSINESS_ERROR') {
		if (error.code && isSafeErrorCode(error.code)) {
			return error.message;
		}
		if (isSafeStatusCode(error.status) && error.isOperational) {
			return error.message;
		}
	}

	if (error.category === 'NETWORK_ERROR') {
		return error.message;
	}

	const fallbackMessages: Record<AppError['category'], string> = {
		API_ERROR: 'An error occurred. Please try again.',
		NETWORK_ERROR: 'Network error. Please check your connection.',
		AUTH_ERROR: 'Authentication failed. Please sign in again.',
		VALIDATION_ERROR: 'Please check your input and try again.',
		BUSINESS_ERROR: 'This action could not be completed. Please try again.',
		INTERNAL_ERROR: 'Something went wrong. Please try again later.',
		UNKNOWN_ERROR: 'An unexpected error occurred. Please try again.',
	};

	return fallbackMessages[error.category] || fallbackMessages.UNKNOWN_ERROR;
}

export function shouldLogError(error: AppError, isDevelopment: boolean): { shouldLog: boolean; level: 'error' | 'warn' | 'info' } {
	if (isDevelopment) {
		return { shouldLog: true, level: error.category === 'INTERNAL_ERROR' ? 'error' : 'warn' };
	}

	if (error.category === 'INTERNAL_ERROR') {
		return { shouldLog: true, level: 'error' };
	}

	if (error.category === 'NETWORK_ERROR' && error.status === 0) {
		return { shouldLog: true, level: 'warn' };
	}

	if (error.status === 429) {
		return { shouldLog: true, level: 'warn' };
	}

	if (error.status >= 500) {
		return { shouldLog: true, level: 'error' };
	}

	return { shouldLog: false, level: 'info' };
}

export function sanitizeErrorForLogging(error: AppError): Record<string, unknown> {
	const sanitized = {
		name: error.name,
		message: error.message,
		status: error.status,
		category: error.category,
		code: error.code,
		context: error.context,
		retryAfter: error.retryAfter,
		isOperational: error.isOperational,
		timestamp: error.timestamp,
	};

	if (error.errors && Object.keys(error.errors).length > 0) {
		const sanitizedErrors: Record<string, unknown> = {};
		for (const [topKey, topValue] of Object.entries(error.errors)) {
			if (topValue && typeof topValue === 'object' && !Array.isArray(topValue)) {
				const nestedSanitized: Record<string, unknown> = {};
				for (const [nestedKey, nestedValue] of Object.entries(topValue)) {
					if (typeof nestedValue === 'string') {
						nestedSanitized[nestedKey] = '[REDACTED]';
					} else if (Array.isArray(nestedValue)) {
						nestedSanitized[nestedKey] = nestedValue.map(() => '[REDACTED]');
					} else {
						nestedSanitized[nestedKey] = '[REDACTED]';
					}
				}
				sanitizedErrors[topKey] = nestedSanitized;
			} else if (typeof topValue === 'string') {
				sanitizedErrors[topKey] = '[REDACTED]';
			} else if (Array.isArray(topValue)) {
				sanitizedErrors[topKey] = topValue.map(() => '[REDACTED]');
			} else {
				sanitizedErrors[topKey] = '[REDACTED]';
			}
		}
		Object.assign(sanitized, { errors: sanitizedErrors });
	}

	return sanitized;
}

export function createNormalizedError(error: unknown, isDevelopment: boolean): NormalizedError {
	const normalized = normalizeError(error);
	const displayMessage = getDisplayMessage(normalized, isDevelopment);
	const { shouldLog, level } = shouldLogError(normalized, isDevelopment);

	return {
		error: normalized,
		displayMessage,
		shouldLog,
		logLevel: level,
	};
}