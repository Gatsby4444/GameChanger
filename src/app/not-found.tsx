import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-3 px-5 pt-20 text-center">
      <h1 className="text-xl font-semibold">Page introuvable</h1>
      <p className="text-muted text-sm">
        Elle a peut-être été supprimée, ou tu ne fais pas partie de cette classe.
      </p>
      <LinkButton href="/" className="mt-2">
        Retour à l&apos;accueil
      </LinkButton>
    </main>
  );
}
