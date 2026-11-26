import Link from "next/link";

/**
 * Liens légaux présents en bas de toutes les pages (mentions légales,
 * confidentialité, cookies). « Gérer les cookies » mène à la page qui
 * explique les traceurs utilisés et permet d'effacer ce qui est enregistré
 * sur l'appareil.
 */
export function LegalFooter() {
  return (
    <footer className="mt-12 border-t border-primary/10 pt-5 text-center text-xs text-muted-foreground">
      <nav aria-label="Informations légales" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <Link href="/mentions-legales" className="hover:text-primary hover:underline">Mentions légales</Link>
        <Link href="/confidentialite" className="hover:text-primary hover:underline">Politique de confidentialité</Link>
        <Link href="/cookies" className="hover:text-primary hover:underline">Gérer les cookies</Link>
      </nav>
      <p className="mt-2 opacity-70">© {new Date().getFullYear()} Lisoria</p>
    </footer>
  );
}
