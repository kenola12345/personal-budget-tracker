import { LoginForm } from "@/features/auth/components/login-form";

export function LoginPage() {
  return (
    <div className="m-auto flex w-full max-w-sm flex-col gap-6 rounded-card border border-line bg-surface p-6">
      <div>
        <h2 className="text-xl font-semibold">Log in</h2>
        <p className="text-sm text-muted">One place to see what you have and what you owe.</p>
      </div>
      <LoginForm />
    </div>
  );
}
