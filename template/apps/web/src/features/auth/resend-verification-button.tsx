"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/button/button";
import { authClient, type AuthError } from "@/lib/auth/auth-client";
import { authErrorMessage } from "./lib/auth-error";
import { getReturnTo } from "./lib/return-to";

export function ResendVerificationButton({ email }: Readonly<{ email: string }>) {
  const t = useTranslations("Auth.Verify");
  const tErrors = useTranslations("Auth.Errors");

  const { isPending, isSuccess, mutate } = useMutation<void, AuthError>({
    mutationFn: async () => {
      const { error } = await authClient.sendVerificationEmail({
        callbackURL: getReturnTo(),
        email,
      });
      if (error) throw error;
    },
    onError: (error) => toast.error(authErrorMessage(error, tErrors)),
  });

  return (
    <Button
      disabled={isSuccess}
      isLoading={isPending}
      onClick={() => mutate()}
      size="sm"
      variant="secondary"
    >
      {isSuccess ? t("resent") : t("resendButton")}
    </Button>
  );
}
