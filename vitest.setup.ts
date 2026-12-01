import { vi } from 'vitest';

Object.defineProperty(window, 'location', {
	value: {
		pathname: '/en',
		hostname: 'localhost',
	},
	writable: true,
});

vi.mock('sonner', () => ({
	toast: {
		error: vi.fn(),
		success: vi.fn(),
		info: vi.fn(),
		warning: vi.fn(),
	},
}));

vi.mock('next-intl', () => ({
	useTranslations: () => (key: string) => key,
	useMessages: () => ({}),
}));

vi.mock('next/navigation', () => ({
	useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
	usePathname: () => '/en',
	useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/shared/utils/errors', async (importOriginal) => {
	const actual = await importOriginal();
	return {
		...actual,
		errorConfig: {
			...actual.errorConfig,
			enableDevelopmentDetails: false,
			enableErrorLogging: true,
			logLevel: 'error',
		},
	};
});