'use client';

import { useMessages, useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { toast } from 'sonner';
import { isDevelopmentEnvironment } from '@/shared/utils/errors/error-config';

function ErrorWatcherContent() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const pathname = usePathname();
	const t = useTranslations('AuthErrors');
	const tCommon = useTranslations('common');

	const messages = useMessages();

	const errorKey = searchParams.get('error');
	const errorCode = searchParams.get('errorCode');
	const errorMessage = searchParams.get('errorMessage');
	const errorStatus = searchParams.get('errorStatus');
	const errorCategory = searchParams.get('errorCategory');

	useEffect(() => {
		if (errorKey || errorCode || errorMessage) {
			let displayMessage = '';

			if (errorKey) {
				const authErrors = (messages as Record<string, Record<string, string>>)?.['AuthErrors'];
				const keyExists = authErrors && errorKey in authErrors;

				if (keyExists) {
					displayMessage = t(errorKey);
				} else if (errorMessage) {
					displayMessage = errorMessage;
				} else {
					displayMessage = tCommon('error');
				}
			} else if (errorMessage) {
				displayMessage = errorMessage;
			} else if (errorCode) {
				const authErrors = (messages as Record<string, Record<string, string>>)?.['AuthErrors'];
				const keyExists = authErrors && errorCode in authErrors;

				if (keyExists) {
					displayMessage = t(errorCode);
				} else {
					displayMessage = errorMessage || tCommon('error');
				}
			}

			if (isDevelopmentEnvironment() && errorMessage && errorKey) {
				displayMessage = `[DEV] ${displayMessage} | Backend: ${errorMessage}`;
			}

			toast.error(displayMessage, {
				id: 'auth-error-toast',
			});

			const params = new URLSearchParams(searchParams.toString());
			params.delete('error');
			params.delete('errorCode');
			params.delete('errorMessage');
			params.delete('errorStatus');
			params.delete('errorCategory');
			const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
			router.replace(newUrl, { scroll: false });
		}
	}, [errorKey, errorCode, errorMessage, errorStatus, errorCategory, t, messages, pathname, router, searchParams]);

	return null;
}

export function AuthErrorWatcher() {
	return (
		<Suspense fallback={null}>
			<ErrorWatcherContent />
		</Suspense>
	);
}