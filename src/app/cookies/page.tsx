import { LegalPage, LegalSection } from "@/components/legal-page";
import { ClearLocalDataButton } from "@/components/clear-local-data-button";

/*
 * Cookies et stockage local. Lisoria n'utilise aujourd'hui que du stockage
 * strictement nécessaire au service (exempté de consentement par la CNIL) :
 * c'est pourquoi aucun bandeau de consentement n'est affiché. Si un outil de
 * mesure d'audience, de publicité ou un contenu tiers (vidéo, réseau social)
 * est ajouté un jour, il faudra AJOUTER un bandeau avec « Tout refuser » aussi
 * simple que « Tout accepter », et ne rien charger avant l'accord.
 */
const ROWS: { name: string; role: string; where: string; duration: string }[] = [
  { name: "Session de connexion (Firebase Authentication)", role: "Vous garder connectée pendant votre visite", where: "Stockage du navigateur (IndexedDB)", duration: "Jusqu'à la déconnexion" },
  { name: "lisoria-visited", role: "Ne pas rejouer l'écran d'accueil à chaque page", where: "Session du navigateur", duration: "Fermeture de l'onglet" },
  { name: "lisoria-login-night", role: "Retenir le mode jour ou nuit choisi sur la page de connexion", where: "Local", duration: "Jusqu'à effacement" },
  { name: "lisoria_last_search", role: "Proposer « Ma précédente recherche » à l'ajout d'un livre", where: "Local", duration: "Jusqu'à effacement" },
  { name: "lisoria_daily_quote_seen", role: "Afficher la citation du jour une seule fois par jour", where: "Local", duration: "Jusqu'à effacement" },
  { name: "lisoria_bell_hint_seen", role: "Ne montrer l'astuce de la cloche qu'une fois", where: "Local", duration: "Jusqu'à effacement" },
  { name: "lisoria-share-…", role: "Éviter de republier inutilement votre profil partagé", where: "Session du navigateur", duration: "Fermeture de l'onglet" },
  { name: "lisoria-fcm-token", role: "Savoir que les alertes sur cet appareil sont activées (uniquement si vous les activez)", where: "Local", duration: "Jusqu'à désactivation des alertes" },
];

export default function CookiesPage() {
  return (
    <LegalPage title="Cookies et stockage sur l'appareil" updated="26 novembre 2026">
      <LegalSection title="Ce qu'il faut retenir">
        <ul>
          <li><b>Aucun cookie publicitaire</b>, aucun pixel de réseau social, aucun outil de mesure d'audience, aucun contenu tiers qui vous suive.</li>
          <li>Lisoria n'enregistre sur votre appareil que le strict nécessaire pour fonctionner. Ce stockage est exempté de consentement : <b>il n'y a donc rien à accepter ou refuser</b>, et aucun bandeau ne s'affiche.</li>
          <li>Si un jour un traceur nécessitant votre accord était ajouté, un bandeau vous demanderait votre choix, avec « Tout refuser » aussi simple que « Tout accepter », avant tout dépôt.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Ce qui est enregistré sur votre appareil">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-primary/20 text-xs uppercase tracking-widest text-muted-foreground">
                <th className="py-2 pr-4 font-semibold">Nom</th>
                <th className="py-2 pr-4 font-semibold">À quoi ça sert</th>
                <th className="py-2 pr-4 font-semibold">Où</th>
                <th className="py-2 font-semibold">Durée</th>
              </tr>
            </thead>
            <tbody className="align-top [&_td]:py-3 [&_td]:pr-4 [&_tr]:border-b [&_tr]:border-primary/10">
              {ROWS.map((r) => (
                <tr key={r.name}>
                  <td className="font-mono text-[12.5px]">{r.name}</td>
                  <td>{r.role}</td>
                  <td>{r.where}</td>
                  <td>{r.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Si vous activez les alertes sur l'appareil, le navigateur conserve aussi un identifiant technique géré par Firebase pour
          les acheminer. Vous les retirez depuis la cloche, rubrique « Alertes sur cet appareil ».
        </p>
        <p>
          Si vous vous connectez avec Google ou Apple, ces services peuvent déposer leurs propres cookies sur leur page de
          connexion : ils sont régis par leurs règles, non par celles de Lisoria.
        </p>
      </LegalSection>

      <LegalSection title="Gérer vos choix">
        <p>Vous pouvez effacer les réglages mémorisés par Lisoria sur cet appareil :</p>
        <ClearLocalDataButton />
        <p>
          Vous pouvez aussi supprimer à tout moment les données de Lisoria depuis les réglages de votre navigateur (« Effacer les
          données de navigation »). Cela vous déconnectera.
        </p>
      </LegalSection>

      <LegalSection title="Pour en savoir plus">
        <p>Le traitement de vos données personnelles est détaillé dans la <a href="/confidentialite">politique de confidentialité</a>.</p>
      </LegalSection>
    </LegalPage>
  );
}
