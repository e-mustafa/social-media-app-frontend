'use client';

import { Component, ErrorInfo, ReactNode } from 'react';
import { createErrorBoundaryError } from '@/shared/utils/errors';
import { errorLogger } from '@/shared/utils/errors';
import { errorConfig } from '@/shared/utils/errors';
import { Button } from '@/shared/components/ui/button';
import { RefreshCwIcon, AlertTriangleIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';

export interface Props {
	children: ReactNode;
	fallback?: ReactNode;
	onError?: (error: Error, errorInfo: ErrorInfo) => void;
	resetKeys?: unknown[];
	resetOnError?: boolean;
}

interface State {
	hasError: boolean;
	error: Error | null;
	errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
	state: State = {
		hasError: false,
		error: null,
		errorInfo: null,
	};

	static getDerivedStateFromError(error: Error): Partial<State> {
		return { hasError: true, error };
	}

	componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
		this.setState({ errorInfo });

		const appError = createErrorBoundaryError(error, errorInfo);
		errorLogger.error('React Error Boundary caught an error', appError, {
			componentStack: errorInfo.componentStack,
		});

		this.props.onError?.(error, errorInfo);
	}

	componentDidUpdate(prevProps: Props): void {
		if (this.state.hasError && this.props.resetKeys) {
			const hasResetKeyChanged = this.props.resetKeys.some(
				(key, index) => key !== prevProps.resetKeys?.[index]
			);
			if (hasResetKeyChanged) {
				this.reset();
			}
		}
	}

	reset = (): void => {
		this.setState({ hasError: false, error: null, errorInfo: null });
	};

	render(): ReactNode {
		if (this.state.hasError) {
			if (this.props.fallback) {
				return this.props.fallback;
			}

			return <DefaultErrorFallback error={this.state.error} resetError={this.reset} />;
		}

		return this.props.children;
	}
}

interface DefaultErrorFallbackProps {
	error: Error | null;
	resetError: () => void;
}

function DefaultErrorFallback({ error, resetError }: DefaultErrorFallbackProps) {
	const t = useTranslations('errorBoundary');
	const isDev = errorConfig.enableDevelopmentDetails;

	return (
		<div className='flex min-h-[300px] w-full items-center justify-center p-4'>
			<div className='rounded-lg border bg-card p-6 text-center shadow-sm max-w-md'>
				<AlertTriangleIcon className='mx-auto h-12 w-12 text-destructive' />
				<h2 className='mt-4 text-lg font-semibold'>{t('title')}</h2>
				<p className='mt-2 text-muted-foreground'>{t('description')}</p>

				{isDev && error && (
					<div className='mt-4 text-left rounded-md bg-muted p-3 text-xs font-mono text-destructive overflow-auto max-h-40'>
						<pre>{error.message}</pre>
						{error.stack && <pre className='mt-2'>{error.stack}</pre>}
					</div>
				)}

				<div className='mt-6 flex gap-2 justify-center'>
					<Button variant='default' onClick={resetError} className='gap-2'>
						<RefreshCwIcon className='h-4 w-4' />
						{t('tryAgain')}
					</Button>
					<Button variant='outline' onClick={() => window.location.reload()}>
						{t('reloadPage')}
					</Button>
				</div>

				<p className='mt-4 text-xs text-muted-foreground'>{t('support')}</p>
			</div>
		</div>
	);
}

export function withErrorBoundary<P extends object>(
	Component: React.ComponentType<P>,
	errorBoundaryProps?: Omit<Props, 'children'>
): React.FC<P> {
	return function WithErrorBoundary(props: P) {
		return (
			<ErrorBoundary {...errorBoundaryProps}>
				<Component {...props} />
			</ErrorBoundary>
		);
	};
}