"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/alert/alert";
import { Button } from "@/components/button/button";
import { Input } from "@/components/input/input";
import { useRouter } from "@/i18n/navigation";
import { authClient, type AuthError, isGoogleEnabled } from "@/lib/auth/auth-client";
import { AuthDivider } from "./auth-divider";
import { GoogleAuthButton } from "./google-auth-button";
import { authErrorMessage } from "./lib/auth-error";
import { getReturnTo } from "./lib/return-to";
import { createSignUpSchema, type SignUpProps } from "./lib/validator";

export function SignUpForm() {
  const router = useRouter();
  const t = useTranslations("Auth.SignUp");
  const tErrors = useTranslations("Auth.Errors");
  const tAll = useTranslations();
  const schema = createSignUpSchema(tAll);
  /** The latest attempt's failure, whichever method it used. */
  const [error, setError] = useState<AuthError | null>(null);

  const { formState, handleSubmit, register, setValue } = useForm<SignUpProps>({
    defaultValues: { confirmPassword: "", email: "", name: "", password: "" },
    resolver: zodResolver(schema),
  });

  const { isPending, mutate } = useMutation<void, AuthError, SignUpProps>({
    mutationFn: async ({ email, name, password }) => {
      const { error } = await authClient.signUp.email({
        // Where the link in the verification mail leads.
        callbackURL: getReturnTo(),
        email,
        name,
        password,
      });
      if (error) throw error;
    },
    onError: (error) => {
      setError(error);
      setValue("password", "");
      setValue("confirmPassword", "");
    },
    onMutate: () => setError(null),
    onSuccess: () => {
      router.push("/verify");
      router.refresh();
    },
  });

  return (
    <div className="w-full">
      {error ? <Alert message={authErrorMessage(error, tErrors)} variant="error" /> : null}
      <form
        className="space-y-3.5"
        data-testid="sign-up-form"
        noValidate
        onSubmit={handleSubmit((data) => mutate(data))}
      >
        <Input
          autoComplete="name"
          disabled={isPending}
          error={formState.errors.name?.message}
          label={t("nameLabel")}
          {...register("name")}
        />
        <Input
          autoComplete="email"
          disabled={isPending}
          error={formState.errors.email?.message}
          label={t("emailLabel")}
          placeholder={t("emailPlaceholder")}
          type="email"
          {...register("email")}
        />
        <Input
          autoComplete="new-password"
          disabled={isPending}
          error={formState.errors.password?.message}
          label={t("passwordLabel")}
          type="password"
          {...register("password")}
        />
        <Input
          autoComplete="new-password"
          disabled={isPending}
          error={formState.errors.confirmPassword?.message}
          label={t("confirmPasswordLabel")}
          type="password"
          {...register("confirmPassword")}
        />
        <Button className="w-full" isLoading={isPending} type="submit">
          {t("submitButton")}
        </Button>
      </form>
      {isGoogleEnabled ? (
        <>
          <AuthDivider />
          <GoogleAuthButton disabled={isPending} onError={setError} />
        </>
      ) : null}
    </div>
  );
}
