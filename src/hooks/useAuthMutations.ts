"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  changeCurrentPassword,
  confirmeemail,
  resendVerificationEmail,
  deleteCurrentAccount,
  editProfil,
  forgotPassword,
  login,
  logout,
  register,
  resetPassword,
  verifyLoginCode,
} from "@/actions/auth/authActions";
import { useAuth } from "@/hooks/useAuth";
import { clearDeviceData } from "@/lib/clear-device-data";

export const authMutations = {
  login: () =>
    mutationOptions({ mutationFn: (data: FormData) => login(null, data) }),
  verifyLoginCode: () => mutationOptions({ mutationFn: verifyLoginCode }),
  register: () =>
    mutationOptions({ mutationFn: (data: FormData) => register(null, data) }),
  confirmeemail: () => mutationOptions({ mutationFn: confirmeemail }),
  resendVerification: () =>
    mutationOptions({ mutationFn: resendVerificationEmail }),
  updateProfile: () =>
    mutationOptions({ mutationFn: (data: FormData) => editProfil(null, data) }),
  forgotPassword: () =>
    mutationOptions({
      mutationFn: (data: FormData) => forgotPassword(null, data),
    }),
  resetPassword: () =>
    mutationOptions({
      mutationFn: (data: FormData) => resetPassword(null, data),
    }),
  changePassword: () => mutationOptions({ mutationFn: changeCurrentPassword }),
  deleteAccount: () => mutationOptions({ mutationFn: deleteCurrentAccount }),
  logout: () =>
    mutationOptions({
      mutationFn: async () => {
        await clearDeviceData();
        await logout();
      },
    }),
};

export function useLogin() {
  const { setUser } = useAuth();
  return useMutation({
    ...authMutations.login(),
    onSuccess: (result) => {
      if (!result.error && result.user) setUser(result.user);
    },
  });
}

export function useVerifyLoginCode() {
  const { setUser } = useAuth();
  return useMutation({
    ...authMutations.verifyLoginCode(),
    onSuccess: (result) => {
      if (!result.error && result.user) setUser(result.user);
    },
  });
}

export function useRegister() {
  const { setUser } = useAuth();
  return useMutation({
    ...authMutations.register(),
    onSuccess: (result) => {
      if (!result.error && result.user) setUser(result.user);
    },
  });
}
export const useConfirmeEmail = () =>
  useMutation(authMutations.confirmeemail());
export const useResendVerification = () =>
  useMutation(authMutations.resendVerification());
export const useForgotPassword = () =>
  useMutation(authMutations.forgotPassword());
export const useResetPassword = () =>
  useMutation(authMutations.resetPassword());
export const useChangePassword = () =>
  useMutation(authMutations.changePassword());

export function useUpdateProfile() {
  const { setUser } = useAuth();
  return useMutation({
    ...authMutations.updateProfile(),
    onSuccess: (result) => {
      if (!result.error && result.user) setUser(result.user);
    },
  });
}

export function useDeleteAccount() {
  const { logout: clearAuth } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    ...authMutations.deleteAccount(),
    onSuccess: (result) => {
      if (result.error) return;
      void clearDeviceData();
      clearAuth();
      queryClient.clear();
    },
  });
}

export function useLogout() {
  const { logout: clearAuth } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    ...authMutations.logout(),
    onSuccess: () => {
      clearAuth();
      queryClient.clear();
    },
  });
}
