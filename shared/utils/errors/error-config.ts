export interface ErrorConfig {
	enableDevelopmentDetails: boolean;
	enableErrorLogging: boolean;
	logLevel: 'error' | 'warn' | 'info' | 'debug';
	fallbackMessages: Record<string, string>;
	safeErrorCodes: string[];
	internalErrorContexts: string[];
	enableErrorBoundaryFallback: boolean;
	maxErrorLogLength: number;
}

const isDevelopment = () => {
	if (typeof process !== 'undefined' && process.env?.NODE_ENV) {
		return process.env.NODE_ENV === 'development';
	}
	if (typeof window !== 'undefined') {
		return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
	}
	return false;
};

export const errorConfig: ErrorConfig = {
	enableDevelopmentDetails: isDevelopment(),
	enableErrorLogging: true,
	logLevel: isDevelopment() ? 'debug' : 'error',
	fallbackMessages: {
		API_ERROR: 'An error occurred. Please try again.',
		NETWORK_ERROR: 'Network error. Please check your connection.',
		AUTH_ERROR: 'Authentication failed. Please sign in again.',
		VALIDATION_ERROR: 'Please check your input and try again.',
		BUSINESS_ERROR: 'This action could not be completed. Please try again.',
		INTERNAL_ERROR: 'Something went wrong. Please try again later.',
		UNKNOWN_ERROR: 'An unexpected error occurred. Please try again.',
	},
	safeErrorCodes: [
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
	],
	internalErrorContexts: [
		'database_error',
		'MongoError',
		'MongooseError',
		'CastError',
		'ValidationError',
		'JsonWebTokenError',
		'TokenExpiredError',
		'internal_server_error',
		'unhandled_error',
		'server_error',
	],
	enableErrorBoundaryFallback: true,
	maxErrorLogLength: 1000,
};

export function getErrorConfig(): ErrorConfig {
	return { ...errorConfig };
}

export function updateErrorConfig(updates: Partial<ErrorConfig>): void {
	Object.assign(errorConfig, updates);
}

export function isDevelopmentEnvironment(): boolean {
	return errorConfig.enableDevelopmentDetails;
}