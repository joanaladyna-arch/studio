import { LegalPage, LegalSection, Todo } from "@/components/legal-page";

/*
 * Mentions légales (LCEN, art. 6-III). Les passages surlignés sont à
 * renseigner par l'éditeur. Une personne qui édite le site à titre non
 * professionnel peut ne donner que les coordonnées de l'hébergeur à la place
 * de son identité (art. 6-III-2 LCEN) ; dès que Lisoria devient payant ou
 * professionnel, l'identité complète est obligatoire.
 */
export default function MentionsLegalesPage() {
  return (
    <LegalPage title="Mentions légales" updated="26 novembre 2026">
      <LegalSection title="Éditeur du site">
        <p>Le site et l'application Lisoria (journal de lecture) sont édités par :</p>
        <ul>
          <li>Nom et prénom, ou raison sociale : <Todo>identité de l'éditeur</Todo></li>
          <li>Statut : <Todo>particulier, entrepreneur individuel, micro-entreprise ou société (forme juridique)</Todo></li>
          <li>Adresse : <Todo>adresse postale</Todo></li>
          <li>E-mail de contact : <Todo>adresse e-mail dédiée</Todo></li>
          <li>Téléphone : <Todo>numéro, facultatif pour un particulier</Todo></li>
          <li>SIRET : <Todo>numéro à 14 chiffres, si activité professionnelle</Todo></li>
          <li>RCS et capital social : <Todo>uniquement si société</Todo></li>
          <li>N° de TVA intracommunautaire : <Todo>uniquement si assujetti à la TVA</Todo></li>
        </ul>
      </LegalSection>

      <LegalSection title="Directeur ou directrice de la publication">
        <p><Todo>nom de la personne responsable de la publication</Todo></p>
      </LegalSection>

      <LegalSection title="Hébergement">
        <p>L'application est hébergée par :</p>
        <ul>
          <li>
            <b>Vercel Inc.</b> (site et application web), <Todo verify>adresse et contact indiqués sur vercel.com/legal</Todo>
          </li>
          <li>
            <b>Google Ireland Limited</b> (Firebase : authentification, base de données, stockage de fichiers, notifications),
            Gordon House, Barrow Street, Dublin 4, Irlande. <Todo verify>numéro de téléphone indiqué par Google pour Firebase</Todo>
          </li>
        </ul>
        <p>Région de la base de données : <Todo>région choisie dans la console Firebase, rubrique Firestore</Todo>.</p>
      </LegalSection>

      <LegalSection title="Contenus publiés par les lectrices et signalement">
        <p>
          Les avis, citations et profils visibles dans la communauté sont publiés par les lectrices sous leur
          responsabilité, et uniquement lorsqu'elles ont activé le partage. Pour signaler un contenu illicite ou
          choquant, utilisez le bouton de signalement présent dans le Lounge ou écrivez à l'adresse de contact
          ci-dessus en indiquant le lien et le motif : le contenu sera examiné rapidement et retiré s'il est manifestement
          illicite.
        </p>
      </LegalSection>

      <LegalSection title="Propriété intellectuelle">
        <p>
          Le nom Lisoria, le logo, les illustrations et les textes propres à l'application sont protégés. Toute
          reproduction ou réutilisation sans autorisation écrite de l'éditeur est interdite. Les contenus saisis par les
          lectrices (notes, avis, citations) leur appartiennent.
        </p>
        <p>
          Les informations sur les livres (titres, auteurs, résumés, couvertures) proviennent de sources publiques et
          partenaires, notamment Google Books, Open Library, la Bibliothèque nationale de France, Apple Books,
          Hardcover et ISBNdb. Les couvertures restent la propriété de leurs éditeurs et ne sont affichées que pour
          identifier les ouvrages.
        </p>
      </LegalSection>

      <LegalSection title="Données personnelles et cookies">
        <p>
          Le traitement de vos données est détaillé dans la <a href="/confidentialite">politique de confidentialité</a>. Le
          stockage sur votre appareil est expliqué dans la page <a href="/cookies">Cookies</a>.
        </p>
      </LegalSection>

      <LegalSection title="Droit applicable">
        <p>Le site est soumis au droit français. En cas de litige, les tribunaux français sont compétents, sous réserve des règles protégeant les consommateurs.</p>
      </LegalSection>
    </LegalPage>
  );
}
