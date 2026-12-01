import { setCookiesTokens } from '@/features/auth/services/manage-cookies';
import { APP_ROUTES } from '@/shared/config/app-configs';
import { configEnv } from '@/shared/config/env';
import { AppError, normalizeError } from '@/shared/utils/errors';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
	const { searchParams } = new URL(req.url);
	const code = searchParams.get('code');
	const locale = searchParams.get('state') || 'en';

	if (!code) {
		return NextResponse.redirect(new URL(`/${locale}${APP_ROUTES.login}?error=NoCode`, configEnv.appUrl));
	}

	try {
		const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({
				code,
				client_id: configEnv.googleClientId,
				client_secret: configEnv.googleClientSecret,
				redirect_uri: `${configEnv.appUrl}/api/auth/callback/google`,
				grant_type: 'authorization_code',
			}),
		});

		if (!tokenRes.ok) {
			throw new AppError({
				message: 'Failed to fetch token from Google',
				status: tokenRes.status,
				category: 'AUTH_ERROR',
				code: 'GOOGLE_TOKEN_FAILED',
				isOperational: true,
			});
		}

		const tokenData = await tokenRes.json();
		const idToken = tokenData.id_token;

		if (!idToken) {
			throw new AppError({
				message: 'Failed to get id_token from Google API',
				status: 400,
				category: 'AUTH_ERROR',
				code: 'GOOGLE_ID_TOKEN_MISSING',
				isOperational: true,
			});
		}

		const backendRes = await fetch(`${configEnv.apiBaseUrl}/auth/social-login/google`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ idToken }),
		});

		const contentType = backendRes.headers.get('content-type');
		const backendData = await backendRes.json();
		if (!backendRes.ok || !contentType || !contentType.includes('application/json')) {
			// const fallbackText = await backendRes.text().catch(() => 'Backend internal error');
			// throw new AppError({
			// 	message: backendData.message || 'Invalid backend server response',
			// 	status: backendRes.status || 500,
			// 	category: backendRes.status >= 500 ? 'INTERNAL_ERROR' : 'AUTH_ERROR',
			// 	code: 'GOOGLE_BACKEND_INVALID_RESPONSE',
			// 	isOperational: backendRes.status < 500,
			// });
		}


		if (!backendData.success) {
			throw new AppError({
				message: backendData.message || 'Failed to authenticate with backend',
				status: backendRes.status || 500,
				category: 'AUTH_ERROR',
				code: backendData.error?.code || 'GOOGLE_BACKEND_AUTH_FAILED',
				errors: backendData.errors,
				context: backendData.error?.context,
				isOperational: true,
			});
		}

		const successRedirectUrl = new URL(`/${locale}${APP_ROUTES.home}`, configEnv.appUrl);
		const response = NextResponse.redirect(successRedirectUrl);

		await setCookiesTokens(backendData.data, { store: response.cookies });

		return response;
	} catch (error) {
		const normalizedError = normalizeError(error);
		console.log(normalizedError);
		console.error('Google callback error:', {
			message: normalizedError.message,
			status: normalizedError.status,
			category: normalizedError.category,
			code: normalizedError.code,
			context: normalizedError.context,
		});

		const errorRedirectUrl = new URL(`/${locale}${APP_ROUTES.login}`, configEnv.appUrl);

		if (normalizedError.code) {
			errorRedirectUrl.searchParams.set('errorCode', normalizedError.code);
		}
		if (normalizedError.message) {
			errorRedirectUrl.searchParams.set('errorMessage', normalizedError.message);
		}
		if (normalizedError.status) {
			errorRedirectUrl.searchParams.set('errorStatus', String(normalizedError.status));
		}
		if (normalizedError.category) {
			errorRedirectUrl.searchParams.set('errorCategory', normalizedError.category);
		}

		return NextResponse.redirect(errorRedirectUrl);
	}
}
