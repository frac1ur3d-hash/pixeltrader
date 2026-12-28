import Link from "next/link";
import LoginForm from "@/components/LoginForm";

export default function Login() {
  return (
    <div className="max-w-md mx-auto space-y-4">
      <h1 className="text-2xl font-bold">Sign in</h1>
      <LoginForm />
      <div className="text-center text-sm text-zinc-500">or</div>
      <a href="/api/auth/google" className="block text-center border border-zinc-700 rounded py-2 hover:border-sky-400">Continue with Google</a>
      <p className="text-sm text-zinc-500">No account? <Link href="/signup" className="text-sky-400">Join free</Link></p>
    </div>
  );
}
