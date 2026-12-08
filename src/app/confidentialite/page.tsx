import { LegalPage, LegalSection, Todo } from "@/components/legal-page";

/*
 * Politique de confidentialité (RGPD, art. 13 ; loi Informatique et Libertés).
 * Rédigée d'après le code de l'application au 26 novembre 2026 : à relire
 * chaque fois qu'on ajoute une collecte (statistiques, publicité, paiement,
 * newsletter…).
 */
export default function ConfidentialitePage() {
  return (
    <LegalPage title="Politique de confidentialité" updated="7 décembre 2026">
      <LegalSection title="En bref">
        <ul>
          <li>Lisoria ne contient <b>aucune publicité</b>, aucun pixel de suivi et aucun outil de mesure d'audience.</li>
          <li>Vos données ne sont <b>jamais vendues</b>.</li>
          <li>Votre bibliothèque, vos notes et vos objectifs restent <b>privés</b>. Seul ce que vous choisissez de partager (profil dans la communauté, activité, avis) devient visible.</li>
          <li>Vous pouvez demander l'accès, la correction ou la suppression de vos données à tout moment.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Qui est responsable de vos données ?">
        <p>
          Le responsable du traitement est l'éditeur de Lisoria, identifié dans les <a href="/mentions-legales">mentions légales</a>.
          Contact pour toute question ou demande : <Todo>adresse e-mail dédiée aux demandes sur les données personnelles</Todo>.
        </p>
      </LegalSection>

      <LegalSection title="Quelles données, pourquoi et sur quelle base légale ?">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-primary/20 text-xs uppercase tracking-widest text-muted-foreground">
                <th className="py-2 pr-4 font-semibold">Données</th>
                <th className="py-2 pr-4 font-semibold">Pourquoi</th>
                <th className="py-2 font-semibold">Base légale</th>
              </tr>
            </thead>
            <tbody className="align-top [&_td]:py-3 [&_td]:pr-4 [&_tr]:border-b [&_tr]:border-primary/10">
              <tr>
                <td><b>Compte</b> : nom ou pseudo, adresse e-mail, mot de passe (jamais lisible : il est géré par Firebase Authentication), ou identité Google / Apple si vous vous connectez avec ces services (nom, e-mail, photo)</td>
                <td>Créer et sécuriser votre compte, vous reconnaître à chaque visite</td>
                <td>Exécution du service demandé</td>
              </tr>
              <tr>
                <td><b>Journal de lecture</b> : livres, statuts, dates, notes, avis, citations, listes (à lire, envies), objectifs, préférences d'affichage, jours d'ouverture de l'application</td>
                <td>Fournir le journal, les statistiques et les badges</td>
                <td>Exécution du service demandé</td>
              </tr>
              <tr>
                <td><b>Images</b> : photo de profil, couvertures importées</td>
                <td>Les afficher dans votre espace</td>
                <td>Exécution du service demandé</td>
              </tr>
              <tr>
                <td><b>Profil de communauté</b> (désactivé par défaut) : nom, photo, présentation, genres préférés, activité partagée, avis publics, lien de profil partagé, abonnements entre lectrices, demandes de recommandations</td>
                <td>Échanger avec les autres lectrices</td>
                <td>Votre consentement, en activant ces options ; retirable à tout moment dans votre Profil ou le Lounge</td>
              </tr>
              <tr>
                <td><b>Notifications</b> : alertes dans la cloche ; pour les alertes sur l'appareil, un identifiant technique d'appareil (jeton Firebase Cloud Messaging)</td>
                <td>Vous prévenir (réponse à une demande, nouvelle abonnée, annonce)</td>
                <td>Votre consentement pour les alertes sur l'appareil (activées par vous, avec l'accord de votre navigateur)</td>
              </tr>
              <tr>
                <td><b>Messages à l'équipe et signalements</b> : votre message, votre nom et votre adresse e-mail de compte</td>
                <td>Répondre à vos demandes, modérer les contenus</td>
                <td>Intérêt légitime (assurer le bon fonctionnement et la sécurité du service)</td>
              </tr>
              <tr>
                <td><b>Recherches de livres</b> : terme tapé, nombre de résultats, date, sans aucun identifiant de compte</td>
                <td>Savoir quels livres manquent pour enrichir le catalogue</td>
                <td>Intérêt légitime. Ne tapez pas d'informations personnelles dans la recherche.</td>
              </tr>
              <tr>
                <td><b>Données techniques</b> : adresse IP, date, pages demandées (journaux de connexion de l'hébergeur)</td>
                <td>Sécurité, prévention des abus, bon fonctionnement</td>
                <td>Intérêt légitime et obligations légales de l'hébergeur</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Aucune donnée n'est utilisée pour de la prospection commerciale ni pour du profilage publicitaire. Aucune décision
          automatisée ne produit d'effet juridique à votre égard.
        </p>
      </LegalSection>

      <LegalSection title="Qui peut voir vos données ?">
        <ul>
          <li><b>L'éditeur de Lisoria</b> et les personnes qu'il autorise à administrer le service, dans la limite de leurs missions. La liste des comptes et les bibliothèques personnelles ne sont consultables que par l'éditeur.</li>
          <li>
            <b>Les autres lectrices</b>, uniquement pour ce que vous avez choisi de rendre visible. Un profil de communauté est lisible par les
            autres lectrices et, techniquement, sans compte : ne publiez rien que vous ne voudriez pas rendre public.
          </li>
          <li>
            <b>Google (Firebase)</b> : authentification, base de données, stockage des images et envoi des alertes sur l'appareil.
            <b> Vercel</b> : hébergement de l'application.
          </li>
          <li>
            <b>Services de données sur les livres</b> (Google Books, Open Library, Bibliothèque nationale de France, Apple Books,
            Hardcover, ISBNdb) : ils reçoivent le titre, l'auteur ou l'ISBN recherché, jamais votre compte. Les couvertures sont chargées
            directement depuis certains de ces services, qui voient alors l'adresse IP de votre appareil.
          </li>
          <li>
            <b>Wiktionnaire</b> (fondation Wikimedia) : les mots de votre nuage lui sont demandés par nos serveurs, pour afficher leur
            définition. Ni votre compte ni votre adresse IP ne sont transmis.
          </li>
          <li>
            <b>Anthropic</b> : une fonction d'enrichissement du catalogue lui envoie des informations sur un livre (titre, auteur, résumé)
            pour proposer des genres ; l'outil d'administration lui envoie des captures d'annonces d'éditeurs. Aucune donnée de compte n'est transmise.
          </li>
        </ul>
        <p>Les polices de caractères sont hébergées sur Lisoria : aucune requête n'est envoyée à Google Fonts.</p>
      </LegalSection>

      <LegalSection title="Transferts hors de l'Union européenne">
        <p>
          Google et Vercel sont des sociétés américaines. Vos données peuvent donc être traitées aux États-Unis, dans le cadre des
          clauses contractuelles types de la Commission européenne ou du cadre de protection des données UE–États-Unis, selon le
          prestataire. <Todo verify>confirmer les garanties dans les conditions de traitement de données de Google Cloud et de Vercel, et la région de la base</Todo>
        </p>
      </LegalSection>

      <LegalSection title="Combien de temps conservons-nous vos données ?">
        <ul>
          <li><b>Compte et journal</b> : tant que votre compte existe. À votre demande de suppression, elles sont effacées sous <Todo>délai, par exemple 30 jours</Todo>.</li>
          <li><b>Compte inactif</b> : <Todo>durée d'inactivité avant suppression, souvent 3 ans — à mettre en œuvre avant de l'annoncer</Todo>.</li>
          <li><b>Messages à l'équipe et signalements</b> : <Todo>durée, par exemple 12 mois après traitement</Todo>.</li>
          <li><b>Statistiques de recherche anonymes</b> : <Todo>durée, par exemple 12 mois</Todo>.</li>
          <li><b>Journaux techniques de l'hébergeur</b> : selon les durées légales, de l'ordre de 12 mois.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Vos droits">
        <p>Vous pouvez à tout moment demander :</p>
        <ul>
          <li>l'<b>accès</b> à vos données et une copie (portabilité) ;</li>
          <li>leur <b>rectification</b> ;</li>
          <li>leur <b>effacement</b>, y compris la suppression de votre compte ;</li>
          <li>la <b>limitation</b> du traitement ou votre <b>opposition</b> à un traitement fondé sur l'intérêt légitime ;</li>
          <li>le <b>retrait de votre consentement</b> (communauté, alertes), sans effet sur ce qui a eu lieu avant.</li>
        </ul>
        <p>
          Écrivez à <Todo>adresse e-mail de contact</Todo>. Une réponse vous est donnée dans un délai d'un mois ; une pièce
          d'identité peut être demandée en cas de doute sur l'identité du demandeur. Vous pouvez aussi définir des directives sur le
          sort de vos données après votre décès.
        </p>
        <p>
          Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la <b>CNIL</b> :
          cnil.fr/fr/plaintes, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07.
        </p>
      </LegalSection>

      <LegalSection title="Sécurité">
        <p>
          Les échanges sont chiffrés (HTTPS), les mots de passe sont gérés par Firebase Authentication et les accès à la base de données
          sont limités par des règles de sécurité. Aucun système n'étant infaillible, nous vous invitons à choisir un mot de passe unique.
        </p>
      </LegalSection>

      <LegalSection title="Âge minimum">
        <p>Lisoria s'adresse aux personnes de 15 ans et plus. En dessous, l'accord d'un parent ou tuteur est nécessaire pour créer un compte.</p>
      </LegalSection>

      <LegalSection title="Cookies et stockage sur l'appareil">
        <p>Voir la page <a href="/cookies">Cookies</a> : Lisoria n'utilise aucun traceur publicitaire ni de mesure d'audience.</p>
      </LegalSection>

      <LegalSection title="Modifications">
        <p>Cette politique peut évoluer, notamment si de nouvelles fonctions apparaissent. La date de dernière mise à jour figure en haut de la page ; en cas de changement important, les lectrices en seront informées dans l'application.</p>
      </LegalSection>
    </LegalPage>
  );
}
