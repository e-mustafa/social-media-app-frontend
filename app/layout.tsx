import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ReactNode } from 'react';

interface RootLayoutProps {
	children: ReactNode;
}
type Props = {
	params: Promise<{ locale: string }>;
};

// Dynamic metadata generator for the localized layout
export async function generateMetadata({ params }: Props): Promise<Metadata> {
	// Await the asynchronous params per Next.js 15+ standards
	const { locale } = await params;

	// Fetch server-side translations dynamically targeting a 'Metadata' namespace in your JSON
	const t = await getTranslations({ locale, namespace: 'metadata' });
	const imageUrl = `/opengraph-image.jpg`;
	return {
		title: t('title'),
		description: t('description'),
		icons: {
			icon: `/favicon.ico`, // Explicitly defining shortcut icons
			apple: `/apple-touch-icon.png`, // Optional: for iOS home screen bookmarks
		},
		openGraph: {
			title: t('title'),
			description: t('description'),
			url: `/${locale}`,
			siteName: t('siteName'),
			locale: locale === 'ar' ? 'ar_EG' : 'en_US',
			type: 'website',
			images: [
				{
					url: imageUrl,
					width: 1200,
					height: 630,
					alt: t('title'), // Highly recommended for SEO accessibility
				},
			],
		},
		twitter: {
			card: 'summary_large_image',
			title: t('title'),
			description: t('description'),
			images: [imageUrl],
		},
	};
}

export default function RootLayout({ children }: RootLayoutProps): ReactNode {
	return children;
}
