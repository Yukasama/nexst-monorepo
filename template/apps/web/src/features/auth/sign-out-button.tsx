"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/button/button";
import { authClient } from "@/lib/auth/auth-client";
import type { AuthError } from "@/lib/auth/auth-client";
import { authErrorMessage } from "./lib/auth-error";

export function SignOutButton() {
  const t = useTranslations("Header");
  const tErrors = useTranslations("Auth.Errors");
  const { isPending, mutate } = useMutation<void, AuthError>({
    mutationFn: async () => {
      const { error } = await authClient.signOut();
      if (error) throw error;
    },
    onError: (error) => toast.error(authErrorMessage(error, tErrors)),
    onSuccess: () => window.location.assign("/"),
  });

  return (
    <Button isLoading={isPending} onClick={() => mutate()} size="sm" variant="outline">
      {t("signOut")}
    </Button>
  );
}
