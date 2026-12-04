/**
 * Colonne de droite de l'accueil : une seule liste ordonnée qui mélange
 *  - les blocs du site (État du dispensaire, Citation, Note de prix) → `type` renseigné
 *  - les encadrés créés par la Direction dans Admin › Tableau de bord REDM → pas de `type`
 * Chacun peut être masqué (`visible: false`) et déplacé.
 */
export type BlocSite = 'etat' | 'citation' | 'tarifs';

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
};

const TYPES: BlocSite[] = ['etat', 'citation', 'tarifs'];

function blocSite(type: BlocSite): Encadre {
  return { id: `site-${type}`, type, titre: BLOCS_SITE[type], texte: '', couleur: '#D1B77C', visible: true };
}

/** Valide la liste enregistrée et y ajoute les blocs du site manquants (ordre d'origine : état, encadrés, citation, tarifs). */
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
  return liste;
}
