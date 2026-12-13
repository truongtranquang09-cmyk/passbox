import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/shared/ui/toast';
import { kycPathForRole } from '@/features/auth/routing';
import { clearSession, getSession } from './session';
import type { ApiError } from './errors';

/**
 * Áp dụng hành động giao diện của một lỗi API: 401 thì đăng xuất, KYC_REQUIRED thì sang /kyc,
 * còn lại hiện thông báo tiếng Việt. Lỗi từng trường (VALIDATION_ERROR) do form tự hiển thị.
 */
export function useApiErrorHandler() {
  const navigate = useNavigate();
  const { notify } = useToast();
  return useCallback(
    (error: ApiError) => {
      const { action, message } = error.ui;
      if (action === 'logout') {
        clearSession();
        navigate('/login', { replace: true });
        notify(message, 'warning');
        return;
      }
      if (action === 'goto-kyc') {
        notify(message, 'warning');
        const role = getSession()?.user.role;
        navigate(role ? kycPathForRole(role) : '/kyc');
        return;
      }
      if (action === 'show-field-errors' && Object.keys(error.fieldErrors).length > 0) return;
      notify(message, 'danger');
    },
    [navigate, notify],
  );
}
