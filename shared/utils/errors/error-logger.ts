import { AppError } from './app-error';
import { errorConfig } from './error-config';
import { sanitizeErrorForLogging } from './error-normalizer';

type LogLevel = 'error' | 'warn' | 'info' | 'debug';

interface LogEntry {
	timestamp: string;
	level: LogLevel;
	message: string;
	error?: Record<string, unknown>;
	context?: Record<string, unknown>;
}

class ErrorLogger {
	private logs: LogEntry[] = [];
	private maxLogs: number;

	constructor(maxLogs = 100) {
		this.maxLogs = maxLogs;
	}

	private shouldLog(level: LogLevel): boolean {
		if (!errorConfig.enableErrorLogging) return false;

		const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
		const configLevelIndex = levels.indexOf(errorConfig.logLevel);
		const messageLevelIndex = levels.indexOf(level);

		return messageLevelIndex >= configLevelIndex;
	}

	private addLog(entry: LogEntry): void {
		this.logs.push(entry);
		if (this.logs.length > this.maxLogs) {
			this.logs.shift();
		}
	}

	log(level: LogLevel, message: string, error?: AppError, context?: Record<string, unknown>): void {
		if (!this.shouldLog(level)) return;

		const entry: LogEntry = {
			timestamp: new Date().toISOString(),
			level,
			message,
			context,
		};

		if (error) {
			entry.error = sanitizeErrorForLogging(error);
		}

		this.addLog(entry);

		const consoleMethod = console[level] || console.log;
		const prefix = `[${level.toUpperCase()}] ${entry.timestamp}`;

		if (error) {
			consoleMethod(`${prefix} ${message}`, entry.error, context || '');
		} else {
			consoleMethod(`${prefix} ${message}`, context || '');
		}
	}

	error(message: string, error?: AppError, context?: Record<string, unknown>): void {
		this.log('error', message, error, context);
	}

	warn(message: string, error?: AppError, context?: Record<string, unknown>): void {
		this.log('warn', message, error, context);
	}

	info(message: string, context?: Record<string, unknown>): void {
		this.log('info', message, undefined, context);
	}

	debug(message: string, context?: Record<string, unknown>): void {
		this.log('debug', message, undefined, context);
	}

	getLogs(): LogEntry[] {
		return [...this.logs];
	}

	clearLogs(): void {
		this.logs = [];
	}

	exportLogs(): string {
		return JSON.stringify(this.logs, null, 2);
	}
}

export const errorLogger = new ErrorLogger(100);

export function logError(error: AppError, context?: Record<string, unknown>): void {
	const { shouldLog, level } = shouldLogError(error, errorConfig.enableDevelopmentDetails);
	if (shouldLog) {
		errorLogger.log(level, error.message, error, context);
	}
}

function shouldLogError(error: AppError, isDevelopment: boolean): { shouldLog: boolean; level: LogLevel } {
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