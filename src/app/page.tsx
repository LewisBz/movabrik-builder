import { Logo } from "@/components/ui";

export default function HomePage() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <Logo />
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl font-semibold text-balance text-fg sm:text-5xl">
          Describe what you want to sell
        </h1>
        <p className="text-lg text-fg-muted">
          Movabrik Builder turns a short description into a complete online store.
        </p>
      </div>
    </main>
  );
}
