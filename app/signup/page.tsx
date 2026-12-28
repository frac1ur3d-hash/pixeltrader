import Link from "next/link";
import SignupForm from "@/components/AuthForms";

export default function Signup() {
  return (
    <div className="max-w-md mx-auto space-y-4">
      <h1 className="text-2xl font-bold">Join PixelTrader — free</h1>
      <p className="text-zinc-400 text-sm">Sign up = start the onboarding game. Paper trading is free forever; Pro unlocks strategies, watchlists and alerts.</p>
      <SignupForm />
      <div className="text-center text-sm text-zinc-500">or</div>
      <a href="/api/auth/google" className="block text-center border border-zinc-700 rounded py-2 hover:border-sky-400">Continue with Google</a>
      <p className="text-sm text-zinc-500">Already have an account? <Link href="/login" className="text-sky-400">Sign in</Link></p>
    </div>
  );
}
