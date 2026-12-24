import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16"
    >
      <h1 className="text-4xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-lg text-zinc-600">The page you are looking for does not exist.</p>
      <Link href="/" className="w-fit underline underline-offset-4">
        Back to home
      </Link>
    </main>
  );
}
