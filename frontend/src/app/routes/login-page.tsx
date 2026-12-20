import { LoginForm } from "@/features/auth/components/login-form";

export function LoginPage() {
  return (
    <div className="m-auto flex w-full max-w-sm flex-col gap-8 py-8">
      <div className="flex flex-col gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-xl bg-brand-600 text-lg font-bold text-white"
        >
          ¥
        </span>
        <div>
          <h2 className="text-3xl font-semibold tracking-tight">Log in</h2>
          <p className="mt-1 text-sm text-muted">Paste your statements, see what you spent.</p>
        </div>
      </div>
      <div className="card p-5 md:p-6">
        <LoginForm />
      </div>
    </div>
  );
}
