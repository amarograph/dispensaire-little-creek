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
  /** blocs du site : couleur d'accent choisie (vide = apparence d'origine) */
  accent?: string;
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

export function nouveauBloc(type: BlocSite): Encadre {
  return { id: `site-${type}`, type, titre: BLOCS_SITE[type], texte: '', couleur: '#D1B77C', visible: !MASQUES_PAR_DEFAUT.includes(type) };
}

/** Blocs du site retirés volontairement de la liste (valeurs valides uniquement). */
export function normaliserSupprimes(raw: unknown): BlocSite[] {
  return (Array.isArray(raw) ? raw : []).filter((t): t is BlocSite => TYPES.includes(t as BlocSite));
}

/**
 * Valide la liste enregistrée et y ajoute les blocs du site manquants
 * (ordre d'origine : état, encadrés, citation, tarifs, puis notes, patients, statistiques).
 * `supprimes` : blocs retirés volontairement, qu'on ne rajoute pas automatiquement.
 */
export function normaliserEncadres(raw: unknown, supprimes: BlocSite[] = []): Encadre[] {
  const liste: Encadre[] = (Array.isArray(raw) ? raw : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object' && typeof (e as Record<string, unknown>).id === 'string')
    .map(e => ({
      id:      String(e.id),
      type:    TYPES.includes(e.type as BlocSite) ? (e.type as BlocSite) : undefined,
      titre:   typeof e.titre === 'string' ? e.titre : '',
      texte:   typeof e.texte === 'string' ? e.texte : '',
      couleur: typeof e.couleur === 'string' && e.couleur ? e.couleur : '#D1B77C',
      accent:  typeof e.accent === 'string' ? e.accent : '',
      visible: e.visible !== false,
    }))
    .filter(e => !e.type || !supprimes.includes(e.type));
  const a = (t: BlocSite) => liste.some(e => e.type === t);
  if (!a('etat') && !supprimes.includes('etat')) liste.unshift(nouveauBloc('etat'));
  if (!a('citation') && !supprimes.includes('citation')) liste.push(nouveauBloc('citation'));
  if (!a('tarifs') && !supprimes.includes('tarifs')) liste.push(nouveauBloc('tarifs'));
  for (const t of MASQUES_PAR_DEFAUT) if (!a(t) && !supprimes.includes(t)) liste.push(nouveauBloc(t));
  return liste;
}
