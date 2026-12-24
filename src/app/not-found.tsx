import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl font-semibold text-balance text-fg sm:text-5xl">Page not found</h1>
        <p className="text-lg text-fg-muted">The page you are looking for does not exist.</p>
      </div>
      <div>
        <ButtonLink href="/" variant="secondary">
          Back to home
        </ButtonLink>
      </div>
    </main>
  );
}
