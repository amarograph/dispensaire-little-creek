/**
 * Colonne de droite de l'accueil : une seule liste ordonnée qui mélange
 *  - les blocs du site (État du dispensaire, Citation, Note de prix, Notes importantes,
 *    Patients en salle, Statistiques) → `type` renseigné
 *  - les encadrés créés par la Direction dans Admin › Tableau de bord REDM → pas de `type`
 * Chacun peut être masqué (`visible: false`) et déplacé.
 * Notes importantes, Patients en salle et Statistiques sont MASQUÉS par défaut : leur contenu
 * se saisit dans l'admin et ils n'apparaissent sur l'accueil qu'une fois activés.
 */
export type BlocSite = 'etat' | 'citation' | 'tarifs' | 'notes' | 'patients' | 'stats';

export interface Encadre {
  id: string;
  type?: BlocSite;
  titre: string;
  texte: string;
  couleur: string;
  visible: boolean;
}

export const BLOCS_SITE: Record<BlocSite, string> = {
  etat:     'État du dispensaire',
  citation: 'Citation',
  tarifs:   'Note de prix (tarifs)',
  notes:    'Notes importantes',
  patients: 'Patients en salle',
  stats:    'Statistiques',
};

/** Blocs dont le contenu se modifie dans une autre section de la page d'admin */
export const BLOCS_AVEC_SECTION: BlocSite[] = ['notes', 'patients', 'stats', 'citation'];

/** Titre du panneau « Notes importantes » : l'ancien nom « Registre du jour », encore enregistré, est remplacé. */
export function titreNotes(valeur?: string): string {
  const v = (valeur ?? '').trim();
  return !v || /^registre du jour$/i.test(v) ? 'Notes importantes' : v;
}

const TYPES = Object.keys(BLOCS_SITE) as BlocSite[];
const MASQUES_PAR_DEFAUT: BlocSite[] = ['notes', 'patients', 'stats'];

function blocSite(type: BlocSite): Encadre {
  return { id: `site-${type}`, type, titre: BLOCS_SITE[type], texte: '', couleur: '#D1B77C', visible: !MASQUES_PAR_DEFAUT.includes(type) };
}

/** Valide la liste enregistrée et y ajoute les blocs du site manquants (ordre d'origine : état, encadrés, citation, tarifs, puis notes, patients, statistiques). */
export function normaliserEncadres(raw: unknown): Encadre[] {
  const liste: Encadre[] = (Array.isArray(raw) ? raw : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object' && typeof (e as Record<string, unknown>).id === 'string')
    .map(e => ({
      id:      String(e.id),
      type:    TYPES.includes(e.type as BlocSite) ? (e.type as BlocSite) : undefined,
      titre:   typeof e.titre === 'string' ? e.titre : '',
      texte:   typeof e.texte === 'string' ? e.texte : '',
      couleur: typeof e.couleur === 'string' && e.couleur ? e.couleur : '#D1B77C',
      visible: e.visible !== false,
    }));
  const a = (t: BlocSite) => liste.some(e => e.type === t);
  if (!a('etat'))     liste.unshift(blocSite('etat'));
  if (!a('citation')) liste.push(blocSite('citation'));
  if (!a('tarifs'))   liste.push(blocSite('tarifs'));
  for (const t of MASQUES_PAR_DEFAUT) if (!a(t)) liste.push(blocSite(t));
  return liste;
}
