'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Emblem, { type EmblemName } from './_components/Emblem';
import { isAdmin as checkIsAdmin, canRead } from '@/lib/permissions';
import { normaliserEncadres, normaliserSupprimes, titreNotes, type BlocSite, type Encadre } from './_lib/encadres';
import { DEFAULT_DISPENSAIRE_STATUS, sanitaireColor, sanitaireLabel, type DispensaireStatus } from './_lib/sanitaireListes';

const DISPLAY = "'Central Station', 'Georgia', serif";
const BODY    = "'Cormorant Garamond', 'Georgia', serif";
const MONO    = "'Libre Baskerville', 'Courier New', monospace";

const MODULES = [
  { id: 'registre-caisses', href: '/redm/registre-caisses', icon: 'argent', label: 'Registre des Caisses', sub: 'SUIVI HEBDOMADAIRE', desc: "Faire sa caisse du jour et suivre son nombre de caisses et son salaire de la semaine.", color: '#B7C3A4', badge: 'RGC' },
  { id: 'comptabilite', href: '/redm/comptabilite',  icon: 'registre', label: 'Comptabilité', sub: 'HONORAIRES & RECETTES', desc: 'Enregistrer les honoraires, suivre les paiements et consulter les comptes du dispensaire.', color: '#D1B77C', badge: 'FIN' },
  { id: 'depot-stock',  href: '/redm/depot-stock',   icon: 'mortier', label: 'Dépôt de Stock', sub: 'RÉAPPROVISIONNEMENT', desc: "Déclarer les plantes, matériaux ou produits ramenés — ajoutés immédiatement à l'inventaire.", color: '#A8B991', badge: 'STK' },
  { id: 'bibliotheque', href: '/redm/bibliotheque',  icon: 'livre', label: 'Bibliothèque',           sub: 'TRAITÉS & MANUELS', desc: "Traités médicaux, formulaires de remèdes et guides de soins de l'époque.",    color: '#AAB9C6', badge: 'REF' },
  { id: 'agenda',       href: '/redm/agenda',        icon: 'calendrier', label: 'Agenda',                 sub: 'RENDEZ-VOUS',       desc: 'Planifier et consulter les rendez-vous du dispensaire. RDV du cabinet anonymisés.', color: '#A8B991', badge: 'AGD' },
  { id: 'evenements',   href: '/redm/evenements',    icon: 'courrier', label: 'Évènements',             sub: 'DOSSIERS & ANIMATIONS', desc: "Dossiers des évènements du dispensaire (Halloween…) : affiches, registre des participants avec leurs résultats aux énigmes, et récompenses.", color: '#E8A04C', badge: 'EVT' },
  { id: 'cabinet',      href: '/redm/cabinet',       icon: 'soins', label: 'Cabinet Thérapeutique',  sub: "SOINS DE L'ÂME",   desc: "Suivi psychologique, consultations de l'esprit et thérapies de l'époque.",   color: '#A8B991', badge: 'PSY' },
  { id: 'obstetrique',  href: '/redm/obstetrique',   icon: 'lit', label: 'Obstétrique',            sub: 'ACCÈS RÉSERVÉ',    desc: 'Suivi de grossesse, accouchements et soins maternels — obstétricien, direction & co-direction.', color: '#A8B991', badge: 'OBS' },
  { id: 'direction',    href: '/redm/direction',     icon: 'caducee', label: 'Direction',              sub: 'ACCÈS RÉSERVÉ',     desc: 'Comptabilité et gestion administrative du dispensaire — direction & co-direction.', color: '#D1B77C', badge: 'DIR' },
];

const DEFAULT_DISPENSAIRE = {
  labelMedecins: 'Médecins',
  labelRisque:   'Risque sanitaire',
  labelEpidemie: 'Épidémie en cours',
  alertMessage: 'Risque sanitaire élevé ou épidémie en cours, veuillez vous protéger et respecter les protocoles à la lettre pour votre sécurité.',
  alertMessageCritique: 'ALERTE CRITIQUE — Risque sanitaire ou épidémie majeure en cours. Isolement immédiat et respect strict des protocoles exigés pour votre sécurité.',
};

const DEFAULT_CITATION = {
  text:   'Primum non nocere. La médecine de 1890 exige autant de courage que de science.',
  author: 'Dr. James Herrington, 1889',
};

const CARD_BG   = 'rgba(24,55,70,0.92)';
const CARD_BG_H = 'rgba(24,55,70,0.97)';

const PANEL: React.CSSProperties = {
  background: 'rgba(24,55,70,0.92)',
  border: '1px solid rgba(180,160,113,0.35)',
};
const PANEL_HEAD: React.CSSProperties = {
  padding: '14px 22px',
  borderBottom: '1px solid rgba(180,160,113,0.22)',
  fontFamily: DISPLAY,
  fontSize: 18,
  color: '#EADCB9',
  letterSpacing: '0.10em',
  background: 'rgba(180,160,113,0.08)',
  textTransform: 'uppercase' as const,
};

export default function RedMDashboardClient({ roles, preview = false }: { roles: string[]; preview?: boolean }) {
  const router = useRouter();
  const isAdmin = checkIsAdmin(roles);
  const canAccessCabinet = isAdmin || roles.some(r => ['redm_therapeute', 'redm_directeur', 'redm_co_directeur'].includes(r));
  const canAccessObstetrique = isAdmin || canRead(roles, 'redm_obstetrique');
  const canAccessDirection = isAdmin || canRead(roles, 'redm_direction');
  const visibleModules = MODULES.filter(m =>
    (m.id !== 'direction' || canAccessDirection) &&
    (m.id !== 'obstetrique' || canAccessObstetrique)
  );
  const [hover, setHover] = useState<string | null>(null);
  const [time, setTime] = useState('──:──');
  const [date, setDate] = useState('');

  const [CITATION, setCitation] = useState(DEFAULT_CITATION);

  /* Colonne de droite : blocs du site + encadrés créés dans Admin › Tableau de bord REDM */
  const [encadres, setEncadres] = useState<Encadre[]>(() => normaliserEncadres([]));
  /* tant que la configuration n'est pas chargée, la colonne de droite reste invisible (évite qu'un bloc masqué clignote) */
  const [encLoaded, setEncLoaded] = useState(preview);
  /* Contenu des anciennes sections de l'admin (Notes importantes, Patients en salle, Statistiques) */
  const [contenus, setContenus] = useState<{
    notes: { heure: string; msg: string; dot: string }[];
    patients: { nom: string; etat: string; col: string }[];
    stats: { label: string; val: string; unit: string; col: string }[];
    titreNotes: string; titrePatients: string;
  }>({ notes: [], patients: [], stats: [], titreNotes: 'Notes importantes', titrePatients: 'Patients en salle' });

  const [DISPENSAIRE,   setDispensaire]   = useState(DEFAULT_DISPENSAIRE);
  const [medecinsCount, setMedecinsCount] = useState<number | null>(null);
  const [preparateursCount, setPreparateursCount] = useState<number | null>(null);
  const [noteZoom, setNoteZoom] = useState(false);

  useEffect(() => {
    if (!noteZoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNoteZoom(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [noteZoom]);
  const [sanitaire,     setSanitaire]     = useState<DispensaireStatus>(DEFAULT_DISPENSAIRE_STATUS);

  type RDV = { id: string; patientNom: string; date: string; heure: string; type: string; statut: string; };
  const [rdvs, setRdvs] = useState<RDV[]>([]);
  const [TITRES] = useState({
    surtitle:      "Dispensaire Medical · Comté de West Elizabeth",
    title:         'Carnet du dispensaire',
    subtitle:      'Registre des soins, actes medicaux et comptabilite',
    modules:       'Modules du Dispensaire',
    panelEtat:     'Etat du Dispensaire',
  });

  useEffect(() => {
    if (preview) return;
    fetch('/api/admin/redm-dashboard', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (!d) return;
        if (d.citation)     setCitation(d.citation);
        if (d.dispensaire)  setDispensaire(c => ({ ...c, ...d.dispensaire }));
        if (d.encadres) setEncadres(normaliserEncadres(d.encadres, normaliserSupprimes(d.blocsSupprimes)));
        setContenus({
          notes:    Array.isArray(d.registre) ? d.registre.filter((r: { heure?: string; msg?: string }) => r && (r.heure || r.msg)) : [],
          patients: Array.isArray(d.patients) ? d.patients.filter((p: { nom?: string }) => p && p.nom) : [],
          stats:    Array.isArray(d.stats) ? d.stats.filter((s: { val?: string }) => s && s.val) : [],
          titreNotes:    titreNotes(d.titres?.panelRegistre),
          titrePatients: d.titres?.panelPatients || 'Patients en salle',
        });
      })
      .catch(() => {})
      .finally(() => setEncLoaded(true));

    fetch('/api/redm/medecins')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d?.medecins)) setMedecinsCount(d.medecins.length); if (Array.isArray(d?.preparateurs)) setPreparateursCount(d.preparateurs.length); })
      .catch(() => {});

    fetch('/api/redm/dispensaire-status')
      .then(r => r.json())
      .then(d => {
        if (d?.epidemie && d?.risque) setSanitaire({ epidemie: d.epidemie, risque: d.risque });
      })
      .catch(() => {});

    Promise.all([
      fetch('/api/agenda-commun').then(r => r.json()).catch(() => []),
      fetch('/api/agenda').then(r => r.json()).catch(() => []),
    ]).then(([commun, cabinet]: [RDV[], RDV[]]) => {
      const todayReal = new Date();
      const todayMidnight = new Date(todayReal.getFullYear(), todayReal.getMonth(), todayReal.getDate());

      function isUpcoming(r: RDV) {
        if (r.statut === 'ANNULÉ' || r.statut === 'PASSÉ') return false;
        const parts = (r.date ?? '').split('/');
        if (parts.length !== 3) return false;
        const [d, m, y] = parts.map(Number);
        if (!d || !m || !y) return false;
        return new Date(y + 136, m - 1, d) >= todayMidnight;
      }

      const communUpcoming = (commun ?? []).filter(isUpcoming);
      const cabinetUpcoming = (cabinet ?? []).filter(isUpcoming)
        .map(r => ({ ...r, patientNom: 'RDV Cabinet Thérapeutique', id: 'cab-' + r.id }));

      const merged = [...communUpcoming, ...cabinetUpcoming].sort((a, b) => {
        const pa = a.date.split('/').map(Number);
        const pb = b.date.split('/').map(Number);
        const da = new Date(pa[2] + 136, pa[1] - 1, pa[0]).getTime();
        const db = new Date(pb[2] + 136, pb[1] - 1, pb[0]).getTime();
        return da !== db ? da - db : a.heure.localeCompare(b.heure);
      });
      setRdvs(merged);
    });
  }, [preview]);

  useEffect(() => {
    const tick = () => {
      const n = new Date();
      setTime(n.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
      const dateStr = n.toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
      setDate(dateStr.replace(String(n.getFullYear()), String(n.getFullYear() - 136)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  /* Position et visibilité d'un bloc du site dans la colonne de droite */
  /* Couleur d'accent choisie dans l'admin pour un bloc du site (vide = apparence d'origine) */
  const accent = (type: BlocSite) => encadres.find(x => x.type === type)?.accent || '';
  const panelAccent = (type: BlocSite): React.CSSProperties => accent(type) ? { borderLeft: `4px solid ${accent(type)}` } : {};
  const headAccent  = (type: BlocSite): React.CSSProperties => accent(type) ? { color: accent(type) } : {};

  const bloc = (type: BlocSite): React.CSSProperties => {
    const e = encadres.find(x => x.type === type);
    return { order: e ? encadres.indexOf(e) : 0, ...(!e || e.visible === false ? { display: 'none' } : {}) };
  };

  return (
    <div style={{ fontFamily: BODY }}>
      <div className="redm-dashboard-columns" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 420px', gap: 20, alignItems: 'start' }}>

        {/* ═══ COLONNE GAUCHE ═══ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

          {/* ── EN-TÊTE ── */}
          <div style={{ ...PANEL, borderLeft: '4px solid #D1B77C', padding: '28px 34px', position: 'relative', overflow: 'hidden' }}>
            <Image src="/logo-dispensaire-complet.webp" alt="Dispensaire de Little Creek" width={140} height={140} sizes="280px" priority draggable={false} style={{ position: 'absolute', top: 12, right: 28, width: 140, height: 140, objectFit: 'contain', pointerEvents: 'none', userSelect: 'none' }} />

            <div>
              <div style={{ fontFamily: MONO, fontSize: 17, color: '#C8BEA5', letterSpacing: '0.16em', marginBottom: 12, textTransform: 'uppercase' }}>
                ✦ {TITRES.surtitle}
              </div>
              <div style={{ fontFamily: DISPLAY, fontSize: 50, color: '#EADCB9', lineHeight: 1.15 }}>
                {TITRES.title}
              </div>
              <div style={{ fontFamily: BODY, fontWeight: 400, fontSize: 24, color: '#C8BEA5', marginTop: 10, letterSpacing: '0.04em' }}>
                {TITRES.subtitle}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 22, paddingTop: 18, borderTop: '1px solid rgba(180,160,113,0.20)' }}>
              <div style={{ fontFamily: MONO, fontSize: 18, color: '#C8BEA5', textTransform: 'capitalize' }}>{date}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <div style={{ fontFamily: MONO, fontSize: 47, color: '#EADCB9', lineHeight: 1, letterSpacing: '0.06em' }}>{time}</div>
                <div>
                  <div style={{ fontFamily: MONO, fontSize: 17, color: '#A8B991', letterSpacing: '0.10em', textTransform: 'uppercase' }}>✦ Ouvert</div>
                  <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 16, color: '#C8BEA5', letterSpacing: '0.08em', textTransform: 'uppercase' }}>En service</div>
                </div>
              </div>
            </div>
          </div>

          {/* ── RÈGLEMENT INTERNE ── */}
          <div
            onClick={() => router.push('/redm/bibliotheque?cat=reglement-interne')}
            style={{ ...PANEL, borderLeft: '4px solid #D1B77C', padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 18, cursor: 'pointer', transition: 'background 0.15s' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#254B5C')}
            onMouseLeave={e => (e.currentTarget.style.background = CARD_BG)}
          >
            <div style={{ width: 46, height: 46, background: 'rgba(209,183,124,0.12)', border: '1px solid rgba(209,183,124,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}><Emblem name="livre" size={40} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: DISPLAY, fontSize: 19, color: '#D1B77C', lineHeight: 1.3 }}>Règlement Interne du Dispensaire</div>
              <div style={{ fontFamily: BODY, fontWeight: 400, fontSize: 15, color: '#C8BEA5' }}>Préambule et 10 chapitres — conduite, hygiène, soins, discipline</div>
            </div>
            <span style={{ fontFamily: MONO, fontSize: 14, color: '#D1B77C', letterSpacing: '0.1em', flexShrink: 0 }}>CONSULTER →</span>
          </div>

          {/* ── SERMENT D'HIPPOCRATE ── */}
          <div
            onClick={() => router.push('/redm/bibliotheque?cat=serment-hippocrate')}
            style={{ ...PANEL, borderLeft: '4px solid #D1B77C', padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 18, cursor: 'pointer', transition: 'background 0.15s' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#254B5C')}
            onMouseLeave={e => (e.currentTarget.style.background = CARD_BG)}
          >
            <div style={{ width: 46, height: 46, background: 'rgba(209,183,124,0.12)', border: '1px solid rgba(209,183,124,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}><Emblem name="caducee" size={40} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: DISPLAY, fontSize: 19, color: '#D1B77C', lineHeight: 1.3 }}>Serment d'Hippocrate</div>
              <div style={{ fontFamily: BODY, fontWeight: 400, fontSize: 15, color: '#C8BEA5' }}>Prêté par Apollon, Esculape, Hygie et Panacée</div>
            </div>
            <span style={{ fontFamily: MONO, fontSize: 14, color: '#D1B77C', letterSpacing: '0.1em', flexShrink: 0 }}>CONSULTER →</span>
          </div>

          {/* ── CIRCUIT DE CUEILLETTE ── */}
          <div
            onClick={() => router.push('/redm/circuit-cueillette')}
            style={{ ...PANEL, borderLeft: '4px solid #4A7A40', padding: '16px 24px', display: 'flex', alignItems: 'center', gap: 18, cursor: 'pointer', transition: 'background 0.15s' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#254B5C')}
            onMouseLeave={e => (e.currentTarget.style.background = CARD_BG)}
          >
            <div style={{ width: 46, height: 46, background: 'rgba(74,122,64,0.14)', border: '1px solid rgba(74,122,64,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}><Emblem name="mortier" size={40} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: DISPLAY, fontSize: 19, color: '#B7C3A4', lineHeight: 1.3 }}>Circuit de Cueillette</div>
              <div style={{ fontFamily: BODY, fontWeight: 400, fontSize: 15, color: '#C8BEA5' }}>Parcours de récolte des plantes médicinales du comté</div>
            </div>
            <span style={{ fontFamily: MONO, fontSize: 14, color: '#B7C3A4', letterSpacing: '0.1em', flexShrink: 0 }}>CONSULTER →</span>
          </div>

          {/* ── PROCHAINS RENDEZ-VOUS ── */}
          <div style={{ ...PANEL, overflow: 'hidden' }}>
            <div style={{ ...PANEL_HEAD, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><Emblem name="calendrier" size={30} />Prochains Rendez-vous</span>
              <button onClick={() => router.push('/redm/agenda')}
                style={{ fontFamily: MONO, fontSize: 14, padding: '5px 12px', cursor: 'pointer', background: 'rgba(209,183,124,0.12)', color: '#D1B77C', border: '1px solid rgba(209,183,124,0.35)', letterSpacing: '0.08em' }}>
                + AGENDA
              </button>
            </div>
            {rdvs.length === 0 ? (
              <div style={{ padding: '22px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: MONO, fontSize: 14, color: '#C8BEA5', letterSpacing: '0.08em' }}>Aucun rendez-vous à venir</span>
                <button onClick={() => router.push('/redm/agenda')}
                  style={{ fontFamily: MONO, fontSize: 14, padding: '5px 12px', cursor: 'pointer', background: 'transparent', color: '#C8BEA5', border: '1px solid rgba(139,90,43,0.30)', letterSpacing: '0.06em' }}>
                  Planifier un RDV →
                </button>
              </div>
            ) : (
              <div>
                {rdvs.slice(0, 5).map((r, i) => {
                  const isCabinet = r.id.startsWith('cab-');
                  const statCol: Record<string, string> = { 'CONFIRMÉ': '#A8B991', 'EN ATTENTE': '#D1B77C', 'ANNULÉ': '#8B4040', 'PASSÉ': '#C8BEA5' };
                  const col = isCabinet ? '#C8BEA5' : (statCol[r.statut] ?? '#C8BEA5');
                  const isFirst = i === 0;
                  return (
                    <div key={r.id}
                      onClick={() => { if (isCabinet && !canAccessCabinet) return; router.push(isCabinet ? '/redm/cabinet/agenda' : '/redm/agenda'); }}
                      style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 22px', borderBottom: i < Math.min(rdvs.length, 5) - 1 ? '1px solid rgba(180,160,113,0.15)' : 'none', cursor: isCabinet && !canAccessCabinet ? 'default' : 'pointer', background: isFirst ? 'rgba(209,183,124,0.04)' : 'transparent', transition: 'background 0.15s', opacity: isCabinet ? 0.7 : 1 }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(209,183,124,0.07)')}
                      onMouseLeave={e => (e.currentTarget.style.background = isFirst ? 'rgba(209,183,124,0.04)' : 'transparent')}>
                      <div style={{ textAlign: 'center', minWidth: 54, flexShrink: 0 }}>
                        <div style={{ fontFamily: MONO, fontSize: 18, color: isFirst && !isCabinet ? '#D1B77C' : '#C8BEA5', lineHeight: 1 }}>{r.heure || '—'}</div>
                        <div style={{ fontFamily: MONO, fontSize: 14, color: '#C8BEA5', marginTop: 2, letterSpacing: '0.06em' }}>{r.date}</div>
                      </div>
                      <div style={{ width: 2, height: 32, background: `${col}60`, flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 16, color: isCabinet ? '#C8BEA5' : '#EADCB9', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontStyle: isCabinet ? 'italic' : 'normal' }}>{r.patientNom}</div>
                        <div style={{ fontFamily: MONO, fontSize: 14, color: '#C8BEA5', letterSpacing: '0.06em' }}>{isCabinet ? 'Cabinet Thérapeutique' : r.type}</div>
                      </div>
                      {!isCabinet && <span style={{ fontFamily: MONO, fontSize: 14, color: col, background: col + '18', padding: '3px 8px', border: `1px solid ${col}35`, letterSpacing: '0.06em', flexShrink: 0 }}>{r.statut}</span>}
                      {isCabinet && <span style={{ fontFamily: MONO, fontSize: 14, color: '#C8BEA5', background: 'rgba(90,74,53,0.15)', padding: '3px 8px', border: '1px solid rgba(90,74,53,0.25)', letterSpacing: '0.06em', flexShrink: 0 }}></span>}
                    </div>
                  );
                })}
                {rdvs.length > 5 && (
                  <div style={{ padding: '10px 22px', fontFamily: MONO, fontSize: 14, color: '#C8BEA5', letterSpacing: '0.08em' }}>
                    +{rdvs.length - 5} autre{rdvs.length - 5 > 1 ? 's' : ''} rendez-vous →
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── SÉPARATEUR ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontFamily: DISPLAY, fontSize: 19, color: '#EADCB9', whiteSpace: 'nowrap', letterSpacing: '0.06em' }}>{TITRES.modules}</span>
            <div style={{ flex: 1, height: 1, background: 'rgba(180,160,113,0.50)' }} />
            <span style={{ fontFamily: BODY, fontWeight: 700, fontSize: 16, color: '#C8BEA5', letterSpacing: '0.08em', textTransform: 'uppercase' }}>{visibleModules.length} Services</span>
          </div>

          {/* ── MODULES ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
            {visibleModules.map(m => {
              const h = hover === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => router.push(m.href)}
                  onMouseEnter={() => setHover(m.id)}
                  onMouseLeave={() => setHover(null)}
                  style={{
                    background: h ? CARD_BG_H : CARD_BG,
                    border: `1px solid ${h ? m.color + '70' : 'rgba(180,160,113,0.30)'}`,
                    borderTop: `3px solid ${h ? m.color : m.color + '66'}`,
                    padding: '20px 18px 16px',
                    cursor: 'pointer',
                    transition: 'all 0.18s',
                    transform: h ? 'translateY(-2px)' : 'none',
                    boxShadow: h ? `0 8px 25px rgba(0,0,0,0.80)` : '0 2px 10px rgba(0,0,0,0.55)',
                    display: 'flex', flexDirection: 'column', gap: 12,
                    position: 'relative', overflow: 'hidden',
                  }}
                >
                  <div style={{ position: 'absolute', bottom: 6, right: 10, fontFamily: DISPLAY, fontSize: 61, color: `${m.color}09`, lineHeight: 1, pointerEvents: 'none', userSelect: 'none' }}>✚</div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ width: 56, height: 56, background: m.color + '12', border: `1px solid ${m.color + '40'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 33 }}>
                      <Emblem name={m.icon as EmblemName} size={50} />
                    </div>
                    <div style={{ fontFamily: BODY, fontWeight: 700, fontSize: 15, padding: '4px 10px', background: m.color + '18', color: m.color === '#D1B77C' ? '#D1B77C' : m.color, border: `1px solid ${m.color + '40'}`, letterSpacing: '0.10em', textTransform: 'uppercase' }}>
                      {m.badge}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontFamily: DISPLAY, fontSize: 24, color: '#EADCB9', lineHeight: 1.2, marginBottom: 5 }}>{m.label}</div>
                    <div style={{ fontFamily: BODY, fontWeight: 700, fontSize: 15, color: m.color === '#D1B77C' ? '#D1B77C' : m.color, letterSpacing: '0.12em', marginBottom: 8, textTransform: 'uppercase' }}>{m.sub}</div>
                    <div style={{ fontFamily: BODY, fontWeight: 400, fontSize: 18, color: '#C8BEA5', lineHeight: 1.65 }}>{m.desc}</div>
                  </div>

                  <div style={{ paddingTop: 10, borderTop: `1px solid ${m.color + '25'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: BODY, fontWeight: 700, fontSize: 15, color: '#C8BEA5', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Disponible</span>
                    <span style={{ fontFamily: MONO, fontSize: 17, color: h ? (m.color === '#D1B77C' ? '#D1B77C' : m.color) : '#C8BEA5', transition: 'color 0.15s' }}>→ Consulter</span>
                  </div>
                </div>
              );
            })}
          </div>

        </div>

        {/* ═══ COLONNE DROITE ═══ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, visibility: encLoaded ? 'visible' : 'hidden' }}>

          {/* Information dispensaire */}
          <div style={bloc('etat')}>
          <div style={{ ...PANEL, ...panelAccent('etat') }}>
            <div style={{ ...PANEL_HEAD, ...headAccent('etat') }}>
              <span>✦ {TITRES.panelEtat}</span>
            </div>
            <div style={{ padding: '16px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: BODY, fontWeight: 400, fontSize: 20, color: '#C8BEA5' }}>N° de compte</span>
                <span style={{ fontFamily: MONO, fontSize: 16, color: '#D1B77C', letterSpacing: '0.07em' }}>● 1967</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: BODY, fontWeight: 400, fontSize: 20, color: '#C8BEA5' }}>{DISPENSAIRE.labelMedecins}</span>
                <span style={{ fontFamily: MONO, fontSize: 16, color: '#D1B77C', letterSpacing: '0.07em' }}>● {medecinsCount ?? '—'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: BODY, fontWeight: 400, fontSize: 20, color: '#C8BEA5' }}>Préparateurs de caisse</span>
                <span style={{ fontFamily: MONO, fontSize: 16, color: '#D1B77C', letterSpacing: '0.07em' }}>● {preparateursCount ?? '—'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid rgba(139,90,43,0.30)' }}>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 20, color: '#EADCB9' }}>Personnel total</span>
                <span style={{ fontFamily: MONO, fontSize: 16, color: '#D1B77C', letterSpacing: '0.07em' }}>● {medecinsCount != null && preparateursCount != null ? medecinsCount + preparateursCount : '—'}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontFamily: BODY, fontWeight: 400, fontSize: 20, color: '#C8BEA5' }}>{DISPENSAIRE.labelRisque}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <span style={{ fontFamily: MONO, fontSize: 16, letterSpacing: '0.07em', color: sanitaireColor(sanitaire.risque) }}>
                    ● {sanitaireLabel(sanitaire.risque)}
                  </span>
                  {canAccessDirection && (
                    <button onClick={() => router.push('/redm/direction/alerte-sanitaire')}
                      style={{ fontFamily: MONO, fontSize: 14, padding: '4px 10px', cursor: 'pointer', background: 'rgba(209,183,124,0.12)', color: '#D1B77C', border: '1px solid rgba(209,183,124,0.35)', letterSpacing: '0.08em' }}>
                      GÉRER
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontFamily: BODY, fontWeight: 400, fontSize: 20, color: '#C8BEA5' }}>{DISPENSAIRE.labelEpidemie}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <span style={{ fontFamily: MONO, fontSize: 16, letterSpacing: '0.07em', color: sanitaireColor(sanitaire.epidemie) }}>
                    ● {sanitaireLabel(sanitaire.epidemie)}
                  </span>
                  {canAccessDirection && (
                    <button onClick={() => router.push('/redm/direction/alerte-sanitaire')}
                      style={{ fontFamily: MONO, fontSize: 14, padding: '4px 10px', cursor: 'pointer', background: 'rgba(209,183,124,0.12)', color: '#D1B77C', border: '1px solid rgba(209,183,124,0.35)', letterSpacing: '0.08em' }}>
                      GÉRER
                    </button>
                  )}
                </div>
              </div>

            </div>
          </div>
          </div>

          {/* Encadrés personnalisés (visibles seulement s'ils sont activés dans l'admin) */}
          {encadres.filter(e => !e.type && e.visible !== false && (e.titre || e.texte)).map(e => (
            <div key={e.id} style={{ ...PANEL, order: encadres.indexOf(e), borderLeft: `4px solid ${e.couleur || '#D1B77C'}`, overflow: 'hidden' }}>
              {e.titre && <div style={{ ...PANEL_HEAD, color: e.couleur || '#EADCB9' }}>{e.titre}</div>}
              {e.texte && (
                <div style={{ padding: '16px 22px', fontFamily: BODY, fontWeight: 400, fontSize: 19, color: '#E3D6B3', lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {e.texte}
                </div>
              )}
            </div>
          ))}

          {/* Citation */}
          <div style={{ ...bloc('citation'), ...PANEL, padding: '20px 24px', borderLeft: '3px solid rgba(180,160,113,0.50)', ...panelAccent('citation') }}>
            <div style={{ fontFamily: BODY, fontWeight: 300, fontSize: 20, color: '#C8BEA5', lineHeight: 1.80, fontStyle: 'italic' }}>
              "{CITATION.text}"
            </div>
            <div style={{ fontFamily: MONO, fontSize: 15, color: accent('citation') || '#C8BEA5', marginTop: 12, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              — {CITATION.author}
            </div>
          </div>

          {/* Notes importantes (masqué tant qu'il n'est pas activé dans l'admin) */}
          {contenus.notes.length > 0 && (
            <div style={{ ...PANEL, ...panelAccent('notes'), ...bloc('notes') }}>
              <div style={{ ...PANEL_HEAD, ...headAccent('notes') }}>✦ {contenus.titreNotes}</div>
              <div style={{ padding: '6px 22px 10px' }}>
                {contenus.notes.map((n, i) => (
                  <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'baseline', padding: '10px 0', borderBottom: i < contenus.notes.length - 1 ? '1px solid rgba(180,160,113,0.15)' : 'none' }}>
                    {n.heure && <span style={{ fontFamily: MONO, fontSize: 15, color: '#D1B77C', minWidth: 52, flexShrink: 0 }}>{n.heure}</span>}
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: n.dot || '#D1B77C', border: '1px solid rgba(234,220,185,0.40)', flexShrink: 0, alignSelf: 'center' }} />
                    <span style={{ fontFamily: BODY, fontWeight: 400, fontSize: 19, color: '#E3D6B3', lineHeight: 1.5, overflowWrap: 'anywhere' }}>{n.msg}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Patients en salle */}
          {contenus.patients.length > 0 && (
            <div style={{ ...PANEL, ...panelAccent('patients'), ...bloc('patients') }}>
              <div style={{ ...PANEL_HEAD, ...headAccent('patients') }}>✦ {contenus.titrePatients}</div>
              <div style={{ padding: '6px 22px 10px' }}>
                {contenus.patients.map((p, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: i < contenus.patients.length - 1 ? '1px solid rgba(180,160,113,0.15)' : 'none' }}>
                    <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 19, color: '#EADCB9', overflowWrap: 'anywhere' }}>{p.nom}</span>
                    {p.etat && <span style={{ fontFamily: MONO, fontSize: 14, color: '#F3EBD2', background: p.col || '#42663C', padding: '3px 10px', letterSpacing: '0.06em', flexShrink: 0 }}>{p.etat}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Statistiques */}
          {contenus.stats.length > 0 && (
            <div style={{ ...PANEL, ...panelAccent('stats'), ...bloc('stats') }}>
              <div style={{ ...PANEL_HEAD, ...headAccent('stats') }}>✦ Statistiques</div>
              <div style={{ padding: '14px 22px 18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {contenus.stats.map((s, i) => (
                  <div key={i} style={{ background: 'rgba(0,0,0,0.22)', borderTop: `3px solid ${s.col || '#D1B77C'}`, padding: '12px 14px' }}>
                    <div style={{ fontFamily: DISPLAY, fontSize: 30, color: '#EADCB9', lineHeight: 1.1 }}>{s.val}{s.unit ? <span style={{ fontSize: 18, color: '#C8BEA5', marginLeft: 3 }}>{s.unit}</span> : null}</div>
                    <div style={{ fontFamily: MONO, fontSize: 12, color: '#C8BEA5', letterSpacing: '0.08em', marginTop: 6 }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Note de prix */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/noteprix.png"
            alt="Note de prix"
            onClick={() => setNoteZoom(true)}
            title="Cliquer pour agrandir"
            style={{ ...bloc('tarifs'), ...(accent('tarifs') ? { border: `4px solid ${accent('tarifs')}`, boxSizing: 'border-box' as const } : {}), width: '100%', display: encadres.find(x => x.type === 'tarifs')?.visible ? 'block' : 'none', borderRadius: 2, boxShadow: '0 4px 16px rgba(74,62,32,0.14)', cursor: 'zoom-in' }}
          />

          {noteZoom && createPortal(
            <div onClick={() => setNoteZoom(false)}
              style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'zoom-out' }}>
              <button onClick={() => setNoteZoom(false)} aria-label="Fermer"
                style={{ position: 'fixed', top: 18, right: 22, fontFamily: MONO, fontSize: 22, lineHeight: 1, padding: '8px 14px', cursor: 'pointer', background: 'rgba(24,55,70,0.95)', color: '#EADCB9', border: '1px solid rgba(180,160,113,0.55)' }}>✕</button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/noteprix.png" alt="Note de prix" onClick={e => e.stopPropagation()}
                style={{ maxWidth: '96vw', maxHeight: '94vh', objectFit: 'contain', boxShadow: '0 8px 40px rgba(0,0,0,0.6)', cursor: 'default' }} />
            </div>,
            document.body
          )}

        </div>
      </div>
    </div>
  );
}
