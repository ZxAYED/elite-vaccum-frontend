"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { FormField } from "@/components/forms/FormField";
import { FormStatus } from "@/components/forms/FormStatus";
import { inputClassName } from "@/components/forms/formStyles";
import { Button } from "@/components/ui/Button";
import { useSchemaForm } from "@/lib/use-schema-form";
import { loginSchema } from "@/lib/validation";
import { toast } from "sonner";
import { useLoginMutation } from "@/redux/api/authApi";
import { useAppDispatch } from "@/redux/hooks";
import { setCredentials } from "@/redux/slices/authSlice";
import type { TechnicianProfileDto } from "@/redux/api/technicianApi";

import { PasswordInput } from "./PasswordInput";

export function LoginForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [loginMutation, { isLoading: isApiLoggingIn }] = useLoginMutation();

  const performLogin = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const rawResponse = await loginMutation({
        email,
        password,
      }).unwrap();

      // Support both direct AuthResponse and wrapped { success: true, data: { user, accessToken, technicianProfile } }
      const payload = rawResponse as unknown as Record<string, unknown>;
      const dataObj =
        payload && typeof payload.data === "object" && payload.data !== null
          ? (payload.data as Record<string, unknown>)
          : payload;

      const user =
        (dataObj.user as typeof rawResponse.user) ||
        (payload.user as typeof rawResponse.user);
      const token =
        (dataObj.accessToken as string) ||
        (dataObj.token as string) ||
        (payload.accessToken as string) ||
        (payload.token as string);

      if (!user || !token) {
        throw new Error("Missing user or access token in login response.");
      }

      const techProfile =
        (dataObj.technicianProfile as TechnicianProfileDto) ||
        (dataObj.profile as TechnicianProfileDto) ||
        ((dataObj.user as Record<string, unknown>)?.technicianProfile as TechnicianProfileDto) ||
        ((user as unknown as Record<string, unknown>)?.technicianProfile as TechnicianProfileDto) ||
        null;

      if (techProfile) {
        user.technicianProfile = techProfile;
        if (!user.avatarUrl && techProfile.avatarUrl) {
          user.avatarUrl = techProfile.avatarUrl;
        }
      }

      dispatch(
        setCredentials({
          user,
          token,
          technicianProfile: techProfile,
        })
      );

      const displayName =
        user.fullName ||
        (user.firstName
          ? `${user.firstName} ${user.lastName || ""}`.trim()
          : user.email);

      toast.success(
        "Signed in successfully!",
        {
          description: `Welcome back, ${displayName}!`,
        }
      );

      const userRole = String(user.role || "").toUpperCase();
      if (userRole === "ADMIN") {
        router.push("/admin");
      } else if (userRole === "TECHNICIAN") {
        router.push("/technician");
      } else {
        router.push("/user");
      }

      return { success: true };
    } catch (err: unknown) {
      const anyErr = err as {
        data?: { message?: string | string[]; error?: string };
        message?: string;
      };
      const errorMessage =
        (Array.isArray(anyErr.data?.message)
          ? anyErr.data.message.join(", ")
          : anyErr.data?.message) ||
        anyErr.data?.error ||
        "Unable to sign in. Please verify your credentials and try again.";

      toast.error("Sign in failed", {
        description: errorMessage,
      });

      return { success: false, error: errorMessage };
    }
  };

  const form = useSchemaForm({
    schema: loginSchema,
    initialValues: {
      email: "",
      password: "",
    },
    onValidSubmit: async (values) => {
      const result = await performLogin(values.email, values.password);
      if (result.success) {
        return {
          type: "success",
          message: "Signed in successfully. Redirecting to dashboard...",
        };
      }
      return {
        type: "error",
        message: result.error || "Sign in failed.",
      };
    },
  });

  const isSubmitting = form.isSubmitting || isApiLoggingIn;

  return (
    <>
      <form className="space-y-5" noValidate onSubmit={form.handleSubmit}>
        <FormStatus status={form.status} />

        <FormField
          error={form.errors.email}
          htmlFor="email"
          label="Email"
          required
        >
          <input
            {...form.getInputProps("email")}
            autoComplete="email"
            className={inputClassName}
            inputMode="email"
            placeholder="name@example.com..."
            spellCheck={false}
            type="email"
          />
        </FormField>

        <FormField
          error={form.errors.password}
          htmlFor="password"
          label="Password"
          required
        >
          <PasswordInput
            {...form.getInputProps("password")}
            autoComplete="current-password"
            placeholder="Enter your password..."
          />
        </FormField>

        <div className="flex justify-end">
          <Link
            className="text-sm font-semibold text-primary transition-opacity hover:opacity-80"
            href="/auth/forgot-password"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          className="mt-2 w-full rounded-[var(--radius-control)] py-6 text-base"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Signing in..." : "Log In"}
        </Button>

        <p className="text-center text-sm text-slate-600 pt-1">
          Don&apos;t have an account?{" "}
          <Link
            className="font-semibold text-primary transition-opacity hover:opacity-80"
            href="/auth/register"
          >
            Sign up
          </Link>
        </p>
      </form>
    </>
  );
}
