import { LoginForm } from "@/features/auth/components/login-form";

export function LoginPage() {
  return (
    <div className="card m-auto flex w-full max-w-sm flex-col gap-6 p-6">
      <div>
        <h2 className="text-xl font-semibold">Log in</h2>
        <p className="text-sm text-muted">Paste your statements, see what you spent.</p>
      </div>
      <LoginForm />
    </div>
  );
}
