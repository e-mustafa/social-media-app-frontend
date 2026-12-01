import { setFieldErrors } from '@/shared/utils/validations/field-errors';
import { UseFormReturn } from 'react-hook-form';
import { toast } from 'sonner';
import { IResponse } from '@/shared/types/index';
import { getErrorDisplayMessage, isAppError, AppError } from '@/shared/utils/errors';

type TFormResponseParams<T> = {
	successMessage?: string;
	errorMessage?: string;
	onSuccess?: () => void;
	onError?: () => void;
};

export function formResponse<T extends Record<string, unknown>>(
	result: IResponse,
	form: UseFormReturn<T>,
	{ successMessage = '', errorMessage = '', onSuccess, onError }: TFormResponseParams<T>,
) {
	if (!result.success) {
		if (result?.errors) {
			setFieldErrors(result.errors.body, form);
		}
		if (result.message) {
			const appError = new AppError({
				message: result.message,
				status: 400,
				category: 'VALIDATION_ERROR',
				errors: result.errors,
				isOperational: true,
			});
			const displayMessage = getErrorDisplayMessage(appError);
			toast.error(errorMessage || displayMessage);
			onError?.();
			return;
		}
	}
	if (result.success) {
		if (result.message) {
			toast.success(successMessage || result.message);
		}

		onSuccess?.();
	}
}

export function handleFormError<T extends Record<string, unknown>>(
	error: unknown,
	form: UseFormReturn<T>,
	{ errorMessage = '', onError }: Pick<TFormResponseParams<T>, 'errorMessage' | 'onError'> = {},
) {
	const displayMessage = isAppError(error) ? getErrorDisplayMessage(error) : (error instanceof Error ? error.message : 'An unexpected error occurred');
	toast.error(errorMessage || displayMessage);
	onError?.();
}