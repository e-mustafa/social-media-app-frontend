import { backendErrors } from '@/shared/types/index';

export type ErrorCategory =
	| 'API_ERROR'
	| 'NETWORK_ERROR'
	| 'AUTH_ERROR'
	| 'VALIDATION_ERROR'
	| 'BUSINESS_ERROR'
	| 'INTERNAL_ERROR'
	| 'UNKNOWN_ERROR';

export interface IAppErrorOptions {
	message: string;
	status?: number;
	category?: ErrorCategory;
	code?: string;
	errors?: backendErrors<unknown>;
	context?: string;
	retryAfter?: number;
	originalError?: unknown;
	isOperational?: boolean;
}

export class AppError extends Error {
	public readonly status: number;
	public readonly category: ErrorCategory;
	public readonly code?: string;
	public readonly errors?: backendErrors<unknown>;
	public readonly context?: string;
	public readonly retryAfter?: number;
	public readonly originalError?: unknown;
	public readonly isOperational: boolean;
	public readonly timestamp: string;

	constructor(options: IAppErrorOptions) {
		super(options.message);
		this.name = 'AppError';
		this.status = options.status ?? 500;
		this.category = options.category ?? 'UNKNOWN_ERROR';
		this.code = options.code;
		this.errors = options.errors;
		this.context = options.context;
		this.retryAfter = options.retryAfter;
		this.originalError = options.originalError;
		this.isOperational = options.isOperational ?? true;
		this.timestamp = new Date().toISOString();

		if (options.originalError instanceof Error && options.originalError.stack) {
			this.stack = options.originalError.stack;
		} else {
			Error.captureStackTrace(this, this.constructor);
		}
	}

	static fromUnknown(error: unknown, fallbackMessage = 'An unexpected error occurred'): AppError {
		if (error instanceof AppError) {
			return error;
		}
		if (error instanceof Error) {
			return new AppError({
				message: error.message || fallbackMessage,
				category: 'UNKNOWN_ERROR',
				originalError: error,
				isOperational: false,
			});
		}
		return new AppError({
			message: fallbackMessage,
			category: 'UNKNOWN_ERROR',
			originalError: error,
			isOperational: false,
		});
	}

	static async fromUnknownAsync(error: unknown, fallbackMessage = 'An unexpected error occurred'): Promise<AppError> {
		if (error instanceof AppError) {
			return error;
		}
		if (error instanceof Response) {
			return AppError.fromResponse(error);
		}
		if (error instanceof Error) {
			return new AppError({
				message: error.message || fallbackMessage,
				category: 'UNKNOWN_ERROR',
				originalError: error,
				isOperational: false,
			});
		}
		return new AppError({
			message: fallbackMessage,
			category: 'UNKNOWN_ERROR',
			originalError: error,
			isOperational: false,
		});
	}

	static fromResponse(response: Response): Promise<AppError> {
		return (async () => {
			const contentType = response.headers.get('content-type');
			let message = `HTTP Error: ${response.status}`;
			let errors: backendErrors<unknown> | undefined;
			let code: string | undefined;
			let context: string | undefined;
			let category: ErrorCategory = 'API_ERROR';
			let isOperational = true;

			if (contentType?.includes('application/json')) {
				try {
					const data = (await response.clone().json()) as {
						message?: string;
						errors?: backendErrors<unknown>;
						error?: { context?: string; code?: string; isOperational?: boolean };
						code?: string;
					};
					message = data.message || message;
					errors = data.errors;
					code = data.code || data.error?.code;
					context = data.error?.context;
					isOperational = data.error?.isOperational ?? true;

					if (response.status === 401) category = 'AUTH_ERROR';
					else if (response.status === 400 && errors) category = 'VALIDATION_ERROR';
					else if (response.status === 403) category = 'AUTH_ERROR';
					else if (response.status === 409) category = 'BUSINESS_ERROR';
					else if (response.status === 422) category = 'VALIDATION_ERROR';
					else if (response.status === 429) category = 'BUSINESS_ERROR';
					else if (response.status >= 500) {
						category = 'INTERNAL_ERROR';
						isOperational = false;
					}
				} catch {
				}
			} else {
				try {
					const text = await response.clone().text();
					if (text) message = text;
				} catch {
				}
				if (response.status >= 500) {
					category = 'INTERNAL_ERROR';
					isOperational = false;
				}
			}

			const retryAfterHeader = response.headers.get('retry-after');
			const retryAfter = retryAfterHeader ? Number(retryAfterHeader) : undefined;

			return new AppError({
				message,
				status: response.status,
				category,
				code,
				errors,
				context,
				retryAfter,
				isOperational,
			});
		})();
	}

	toJSON() {
		return {
			name: this.name,
			message: this.message,
			status: this.status,
			category: this.category,
			code: this.code,
			errors: this.errors,
			context: this.context,
			retryAfter: this.retryAfter,
			isOperational: this.isOperational,
			timestamp: this.timestamp,
			stack: this.stack,
		};
	}
}

export function isAppError(error: unknown): error is AppError {
	return error instanceof AppError;
}

export function isOperationalError(error: unknown): boolean {
	return error instanceof AppError && error.isOperational;
}