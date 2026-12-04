'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { BLOCS_AVEC_SECTION, BLOCS_SITE, nouveauBloc, normaliserEncadres, normaliserSupprimes, titreNotes, type BlocSite, type Encadre } from '@/app/redm/_lib/encadres';

const MONO    = "'Libre Baskerville', Georgia, serif";
const DISPLAY = "'Central Station', Georgia, serif";
const T = {
  bg: '#102B3B', card: '#183746', border: 'rgba(180,160,113,0.40)',
  gold: '#EADCB9', muted: '#C8BEA5', red: '#EFA895', green: '#B7C3A4',
  sepia: '#D4C090',
};

const COLORS_DOT = [
  { label: 'Rouge foncé', val: '#405B4A' },
  { label: 'Vert',        val: '#4B6546' },
  { label: 'Rouge vif',   val: '#254B50' },
  { label: 'Bleu',        val: '#536784' },
];
const COLORS_PATIENT = [
  { label: 'Vert (stable)',    val: '#42663C' },
  { label: 'Rouge (critique)', val: '#963F36' },
  { label: 'Bleu (soigné)',    val: '#4888A8' },
  { label: 'Orange (attente)', val: '#80682D' },
];

const COLORS_ENCADRE = [
  { label: 'Doré',   val: '#D1B77C' },
  { label: 'Vert',   val: '#A8B991' },
  { label: 'Rouge',  val: '#DF9A88' },
  { label: 'Bleu',   val: '#88AAC0' },
  { label: 'Orange', val: '#E8A04C' },
];

interface RegistreItem { heure: string; msg: string; dot: string; }
interface PatientItem  { nom: string; etat: string; col: string; }
interface CitationData { text: string; author: string; }
interface StatItem     { label: string; val: string; unit: string; col: string; }
interface TitresData {
  surtitle: string; title: string; subtitle: string; modules: string;
  panelEtat: string; panelRegistre: string; panelPatients: string;
}
interface DispensaireInfo {
  labelMedecins: string;
  labelRisque: string;
  labelEpidemie: string;
  alertMessageEpidemie: string;
  alertMessageEpidemieCritique: string;
  alertMessageRisque: string;
  alertMessageRisqueCritique: string;
}
interface DashboardConfig {
  registre: RegistreItem[]; patients: PatientItem[];
  citation: CitationData; stats: StatItem[]; titres: TitresData;
  dispensaire: DispensaireInfo;
  encadres: Encadre[];
  /** blocs du site retirés de la liste (restaurables) */
  blocsSupprimes: BlocSite[];
}

const DEFAULTS: DashboardConfig = {
  encadres: normaliserEncadres([]),
  blocsSupprimes: [],
  titres: {
    surtitle:      "Dispensaire Medical · Comté de West Elizabeth",
    title:         'Carnet du dispensaire',
    subtitle:      'Registre des soins, actes medicaux et comptabilite',
    modules:       'Modules du Dispensaire',
    panelEtat:     'Etat du Dispensaire',
    panelRegistre: 'Notes importantes',
    panelPatients: 'Patients en Salle',
  },
  dispensaire: {
    labelMedecins: 'Médecins',
    labelRisque:   'Risque sanitaire',
    labelEpidemie: 'Épidémie en cours',
    alertMessageEpidemie: 'Risque épidémie en cours, veuillez vous protéger et respecter les protocoles à la lettre pour votre sécurité.',
    alertMessageEpidemieCritique: 'ALERTE CRITIQUE — Épidémie majeure en cours. Isolement immédiat et respect strict des protocoles exigés pour votre sécurité.',
    alertMessageRisque: 'Risque sanitaire élevé, veuillez vous protéger et respecter les protocoles à la lettre pour votre sécurité.',
    alertMessageRisqueCritique: 'ALERTE CRITIQUE — Risque sanitaire majeur en cours. Isolement immédiat et respect strict des protocoles exigés pour votre sécurité.',
  },
  registre: [
    { heure: '08h14', msg: 'Consultation — blessure par balle, M. Calloway', dot: '#405B4A' },
    { heure: '07h42', msg: "Délivrance d'un certificat de bonne santé",      dot: '#4B6546' },
    { heure: '06h55', msg: "Arrivée d'un convoi — 3 blessés du ranch Ford",  dot: '#254B50' },
    { heure: '06h10', msg: 'Renouvellement du stock de laudanum',             dot: '#536784' },
  ],
  patients: [
    { nom: 'Elijah Calloway',  etat: 'Stable',     col: '#42663C' },
    { nom: 'Mary Sue Henkel',  etat: 'Critique',   col: '#963F36' },
    { nom: 'Tom "Buck" Walsh', etat: 'Soigné',     col: '#4888A8' },
    { nom: 'Rev. John Marsh',  etat: 'En attente', col: '#80682D' },
  ],
  citation: {
    text:   'Primum non nocere. La médecine de 1890 exige autant de courage que de science.',
    author: 'Dr. James Herrington, 1889',
  },
  stats: [
    { label: 'PATIENTS / 24H', val: '7',   unit: '',  col: '#244958' },
    { label: 'ACTES RÉALISÉS', val: '14',  unit: '',  col: '#42663C' },
    { label: 'TAUX SURVIE',    val: '85',  unit: '%', col: '#254B50' },
    { label: 'JOURS EN POSTE', val: '312', unit: '',  col: '#4888A8' },
  ],
};

function inp(extra?: React.CSSProperties): React.CSSProperties {
  return {
    padding: '9px 13px',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(180,160,113,0.30)',
    borderRadius: 7,
    color: '#E8D8B0',
    fontFamily: MONO,
    fontSize: 15,
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box' as const,
    cursor: 'text',
    ...extra,
  };
}

function ColorSelect({ value, onChange, options }: {
  value: string;
  onChange: (v: string) => void;
  options: { label: string; val: string }[];
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', background: value || 'rgba(180,160,113,0.35)', flexShrink: 0 }} />
      <select value={value} onChange={e => onChange(e.target.value)}
        style={{ padding: '9px 10px', background: '#102B3B', border: '1px solid rgba(180,160,113,0.30)', borderRadius: 7, color: '#E8D8B0', fontFamily: MONO, fontSize: 14, cursor: 'pointer', width: 160 }}>
        {options.map(o => <option key={o.val} value={o.val}>{o.label}</option>)}
      </select>
    </div>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <div style={{ fontFamily: DISPLAY, color: T.gold, fontSize: 22, fontWeight: 700, letterSpacing: 2, marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
      {title}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div style={{ color: T.muted, fontSize: 12, letterSpacing: 2, marginBottom: 6, textTransform: 'uppercase' as const }}>{children}</div>;
}

export default function RedmDashboardAdmin() {
  const router = useRouter();

  /* cfg holds the SOURCE OF TRUTH for colors + array structure.
     Text inputs are UNCONTROLLED (defaultValue) — we read them on save. */
  const [cfg, setCfg]         = useState<DashboardConfig>(DEFAULTS);
  const [loaded, setLoaded]   = useState(false);
  const [saving, setSaving]   = useState(false);
  const [toast, setToast]     = useState('');
  const [dbError, setDbError] = useState('');
  /* formKey: incrementing this causes the uncontrolled inputs to remount
     with fresh defaultValues (after data loads, or after add/remove). */
  const [formKey, setFormKey] = useState(0);

  const hasFetched = useRef(false);
  const formRef    = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;

    fetch('/api/admin/redm-dashboard', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (d?.__error) {
          setDbError(d.__error);
        } else if (d) {
          setCfg(c => ({
            ...c, ...d,
            titres:      { ...DEFAULTS.titres,      ...(d.titres ?? {}), panelRegistre: titreNotes(d.titres?.panelRegistre) },
            dispensaire: { ...DEFAULTS.dispensaire, ...(d.dispensaire ?? {}) },
            encadres:    normaliserEncadres(d.encadres, normaliserSupprimes(d.blocsSupprimes)),
            blocsSupprimes: normaliserSupprimes(d.blocsSupprimes),
          }));
          setFormKey(k => k + 1); // remount inputs with loaded defaultValues
        }
        setLoaded(true);
      })
      .catch(e => { setDbError(String(e)); setLoaded(true); });
  }, []);

  function showToast(msg: string) { setToast(msg); setTimeout(() => setToast(''), 3000); }

  /* Read all text values from the uncontrolled inputs in the DOM */
  function readText(name: string): string {
    const el = formRef.current?.querySelector(`[data-field="${name}"]`) as HTMLInputElement | HTMLTextAreaElement | null;
    return el?.value ?? '';
  }

  function collectCfg(): DashboardConfig {
    const t = cfg.titres;
    return {
      blocsSupprimes: cfg.blocsSupprimes,
      encadres: cfg.encadres.map((e, i) => e.type ? e : ({
        id:      e.id,
        titre:   readText(`encadres.${i}.titre`).trim(),
        texte:   readText(`encadres.${i}.texte`),
        couleur: e.couleur,
        visible: e.visible,
      })),
      titres: {
        surtitle:      readText('titres.surtitle')      || t.surtitle,
        title:         readText('titres.title')          || t.title,
        subtitle:      readText('titres.subtitle')       || t.subtitle,
        modules:       readText('titres.modules')        || t.modules,
        panelEtat:     readText('titres.panelEtat')      || t.panelEtat,
        panelRegistre: readText('titres.panelRegistre')  || t.panelRegistre,
        panelPatients: readText('titres.panelPatients')  || t.panelPatients,
      },
      dispensaire: {
        labelMedecins:                readText('dispensaire.labelMedecins')                || cfg.dispensaire.labelMedecins,
        labelRisque:                  readText('dispensaire.labelRisque')                  || cfg.dispensaire.labelRisque,
        labelEpidemie:                readText('dispensaire.labelEpidemie')                || cfg.dispensaire.labelEpidemie,
        alertMessageEpidemie:         readText('dispensaire.alertMessageEpidemie')         || cfg.dispensaire.alertMessageEpidemie,
        alertMessageEpidemieCritique: readText('dispensaire.alertMessageEpidemieCritique') || cfg.dispensaire.alertMessageEpidemieCritique,
        alertMessageRisque:           readText('dispensaire.alertMessageRisque')           || cfg.dispensaire.alertMessageRisque,
        alertMessageRisqueCritique:   readText('dispensaire.alertMessageRisqueCritique')   || cfg.dispensaire.alertMessageRisqueCritique,
      },
      registre: cfg.registre.map((r, i) => ({
        heure: readText(`registre.${i}.heure`) || r.heure,
        msg:   readText(`registre.${i}.msg`)   || r.msg,
        dot:   r.dot,
      })),
      patients: cfg.patients.map((p, i) => ({
        nom:  readText(`patients.${i}.nom`)  || p.nom,
        etat: readText(`patients.${i}.etat`) || p.etat,
        col:  p.col,
      })),
      stats: cfg.stats.map((s, i) => ({
        ...s,
        val: readText(`stats.${i}.val`) || s.val,
      })),
      citation: {
        text:   readText('citation.text')   || cfg.citation.text,
        author: readText('citation.author') || cfg.citation.author,
      },
    };
  }

  async function save() {
    const data = collectCfg();
    setSaving(true);
    const r = await fetch('/api/admin/redm-dashboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    setSaving(false);
    if (r.ok) {
      setCfg(data);
      showToast('✓ Sauvegardé avec succès');
    } else {
      showToast('✗ Erreur lors de la sauvegarde');
    }
  }

  /* Structural mutations: collect text, apply change, bump formKey */
  function mutate(fn: (current: DashboardConfig) => DashboardConfig) {
    const collected = collectCfg();
    setCfg(fn(collected));
    setFormKey(k => k + 1);
  }

  function addEncadre() {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    mutate(c => {
      // placé après le dernier encadré personnalisé, sinon juste sous « État du dispensaire »
      let at = -1;
      c.encadres.forEach((e, k) => { if (!e.type) at = k; });
      if (at < 0) at = c.encadres.findIndex(e => e.type === 'etat');
      const a = [...c.encadres]; a.splice(at + 1, 0, { id, titre: '', texte: '', couleur: '#D1B77C', visible: true });
      return { ...c, encadres: a };
    });
  }
  function removeEncadre(i: number) {
    if (!window.confirm('Supprimer cet encadré ? (Pour le cacher seulement, utilise « Masqué ».)')) return;
    mutate(c => ({ ...c, encadres: c.encadres.filter((_, j) => j !== i) }));
  }
  function removeBloc(i: number) {
    const e = cfg.encadres[i]; if (!e?.type) return;
    if (!window.confirm(`Retirer « ${BLOCS_SITE[e.type]} » de l'accueil ? Son contenu est conservé : tu pourras le remettre ensuite.`)) return;
    mutate(c => ({ ...c, encadres: c.encadres.filter((_, j) => j !== i), blocsSupprimes: [...c.blocsSupprimes, e.type!] }));
  }
  function restoreBloc(type: BlocSite) {
    mutate(c => ({ ...c, encadres: [...c.encadres, nouveauBloc(type)], blocsSupprimes: c.blocsSupprimes.filter(t => t !== type) }));
  }
  function moveEncadre(i: number, d: -1 | 1) {
    mutate(c => {
      const a = [...c.encadres]; const j = i + d;
      if (j < 0 || j >= a.length) return c;
      [a[i], a[j]] = [a[j], a[i]];
      return { ...c, encadres: a };
    });
  }
  function setEncadreProp(i: number, patch: Partial<Encadre>) {
    setCfg(c => { const a = [...c.encadres]; a[i] = { ...a[i], ...patch }; return { ...c, encadres: a }; });
  }

  function addRegistre()             { mutate(c => ({ ...c, registre: [...c.registre, { heure: '', msg: '', dot: '#405B4A' }] })); }
  function removeRegistre(i: number) { mutate(c => ({ ...c, registre: c.registre.filter((_, j) => j !== i) })); }
  function setRegistreDot(i: number, dot: string) {
    setCfg(c => { const a = [...c.registre]; a[i] = { ...a[i], dot }; return { ...c, registre: a }; });
  }

  function addPatient()             { mutate(c => ({ ...c, patients: [...c.patients, { nom: '', etat: '', col: '#42663C' }] })); }
  function removePatient(i: number) { mutate(c => ({ ...c, patients: c.patients.filter((_, j) => j !== i) })); }
  function setPatientCol(i: number, col: string) {
    setCfg(c => { const a = [...c.patients]; a[i] = { ...a[i], col }; return { ...c, patients: a }; });
  }

  if (!loaded) {
    return (
      <div style={{ minHeight: '100vh', background: T.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: T.muted, fontFamily: MONO, fontSize: 18 }}>
        Chargement…
      </div>
    );
  }

  const btnAdd: React.CSSProperties = {
    marginTop: 8, padding: '9px 18px',
    background: 'rgba(180,160,113,0.07)', border: `1px solid ${T.border}`,
    borderRadius: 8, color: T.gold, cursor: 'pointer', fontSize: 15,
    alignSelf: 'flex-start', fontFamily: MONO,
  };
  const btnDel: React.CSSProperties = {
    padding: '9px 13px', background: 'rgba(200,80,80,0.10)',
    border: '1px solid rgba(200,80,80,0.30)', borderRadius: 7,
    color: T.red, cursor: 'pointer', fontSize: 16, flexShrink: 0, fontFamily: MONO,
  };
  const btnSave: React.CSSProperties = {
    padding: '14px 32px', background: 'rgba(80,200,120,0.15)',
    border: '1px solid rgba(80,200,120,0.45)', borderRadius: 10,
    color: T.green, fontFamily: MONO, fontSize: 17,
    cursor: saving ? 'default' : 'pointer', opacity: saving ? 0.6 : 1,
  };

  return (
    <div style={{ minHeight: '100vh', background: T.bg, color: '#EADCB9', fontFamily: MONO, padding: '40px 56px' }} ref={formRef}>

      {/* Toast */}
      {toast && (
        <div style={{ position: 'fixed', top: 24, right: 24, zIndex: 9999, padding: '14px 24px', background: toast.startsWith('✓') ? 'rgba(80,200,120,0.15)' : 'rgba(200,80,80,0.15)', border: `1px solid ${toast.startsWith('✓') ? T.green : T.red}88`, borderRadius: 10, color: toast.startsWith('✓') ? T.green : T.red, fontSize: 17 }}>
          {toast}
        </div>
      )}

      {/* Erreur DB */}
      {dbError && (
        <div style={{ marginBottom: 28, padding: '18px 24px', background: 'rgba(200,80,80,0.10)', border: '1px solid rgba(200,80,80,0.40)', borderRadius: 12, color: T.red, fontSize: 16 }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Erreur base de données — la table <code style={{ background: 'rgba(0,0,0,0.3)', padding: '2px 7px', borderRadius: 4 }}>site_config</code> n'existe pas encore.</div>
          <div style={{ color: '#EFA895', fontSize: 14, marginBottom: 12 }}>Erreur : {dbError}</div>
          <div style={{ fontSize: 14, color: '#EFA895' }}>Exécute ce SQL dans Supabase :</div>
          <pre style={{ background: 'rgba(0,0,0,0.4)', padding: '12px 16px', borderRadius: 8, marginTop: 8, fontSize: 13, color: '#E0C0C0', overflowX: 'auto' }}>
{`CREATE TABLE site_config (
  key   text PRIMARY KEY,
  value jsonb NOT NULL
);`}
          </pre>
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 40 }}>
        <div>
          <div style={{ fontFamily: DISPLAY, color: T.gold, fontSize: 48, fontWeight: 700, letterSpacing: 4, lineHeight: 1 }}>TABLEAU DE BORD REDM</div>
          <div style={{ color: T.muted, fontSize: 16, letterSpacing: 3, marginTop: 8 }}>Édition du contenu de la page d'accueil RedM</div>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button onClick={save} disabled={saving} style={btnSave}>
            {saving ? '...' : 'Sauvegarder tout'}
          </button>
          <a href="/redm" style={{ padding: '14px 24px', background: 'transparent', border: `1px solid ${T.border}`, borderRadius: 10, color: T.muted, fontFamily: MONO, fontSize: 17, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
            Accueil
          </a>
          <a href="/admin" style={{ padding: '14px 24px', background: 'transparent', border: `1px solid ${T.border}`, borderRadius: 10, color: T.muted, fontFamily: MONO, fontSize: 17, textDecoration: 'none', display: 'flex', alignItems: 'center' }}>
            ← Admin
          </a>
        </div>
      </div>

      {/* ── ALL FORM CONTENT — key=formKey forces remount on data load / structural changes ── */}
      <div key={formKey} style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>

        {/* ENCADRÉS DE L'ACCUEIL */}
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: '28px 32px' }}>
          <SectionTitle title="COLONNE DE DROITE DE L'ACCUEIL" />
          <div style={{ fontSize: 14, color: T.muted, lineHeight: 1.7, marginBottom: 18 }}>
            Les blocs de la colonne de droite, dans l'ordre où ils s'affichent. Les <b style={{ color: T.gold }}>blocs du site</b> (État du dispensaire, Citation, Note de prix, Notes importantes, Patients en salle, Statistiques)
            peuvent être masqués ou déplacés (Notes importantes, Patients en salle et Statistiques sont masqués tant que tu ne les actives pas) ; tes propres encadrés se créent, se modifient et se suppriment ici. Un bloc <b style={{ color: T.gold }}>Masqué</b> reste enregistré mais
            n'apparaît pas. Clique sur « Sauvegarder tout » pour appliquer.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {cfg.encadres.map((e, i) => e.type ? (
              <div key={e.id} style={{ background: 'rgba(0,0,0,0.12)', border: '1px solid rgba(255,255,255,0.07)', borderLeft: `5px solid ${e.visible ? (e.accent || T.sepia) : 'rgba(180,160,113,0.25)'}`, borderRadius: 10, padding: '14px 18px', opacity: e.visible ? 1 : 0.65, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 220, fontSize: 17, color: T.gold }}>{BLOCS_SITE[e.type!]}{BLOCS_AVEC_SECTION.includes(e.type!) && <span style={{ fontSize: 13, color: T.muted, marginLeft: 10 }}>— contenu à modifier plus bas</span>}</span>
                <ColorSelect value={e.accent ?? ''} onChange={v => setEncadreProp(i, { accent: v })} options={[{ label: 'Par défaut', val: '' }, ...COLORS_ENCADRE]} />
                <span style={{ fontSize: 12, letterSpacing: 2, color: T.muted, textTransform: 'uppercase' }}>Bloc du site</span>
                <button onClick={() => setEncadreProp(i, { visible: !e.visible })}
                  title={e.visible ? 'Cliquer pour le masquer' : 'Cliquer pour l’afficher'}
                  style={{ padding: '9px 16px', borderRadius: 7, fontFamily: MONO, fontSize: 14, cursor: 'pointer', background: e.visible ? 'rgba(80,200,120,0.15)' : 'rgba(200,80,80,0.12)', color: e.visible ? T.green : T.red, border: `1px solid ${e.visible ? 'rgba(80,200,120,0.45)' : 'rgba(200,80,80,0.35)'}`, whiteSpace: 'nowrap' }}>
                  {e.visible ? '● Visible' : '○ Masqué'}
                </button>
                <button onClick={() => moveEncadre(i, -1)} disabled={i === 0} title="Monter" style={{ ...btnAdd, marginTop: 0, padding: '9px 13px', opacity: i === 0 ? 0.35 : 1 }}>↑</button>
                <button onClick={() => moveEncadre(i, 1)} disabled={i === cfg.encadres.length - 1} title="Descendre" style={{ ...btnAdd, marginTop: 0, padding: '9px 13px', opacity: i === cfg.encadres.length - 1 ? 0.35 : 1 }}>↓</button>
                <button onClick={() => removeBloc(i)} title="Retirer de l'accueil" style={btnDel}>✕</button>
              </div>
            ) : (
              <div key={e.id} style={{ background: 'rgba(0,0,0,0.22)', border: '1px solid rgba(255,255,255,0.07)', borderLeft: `5px solid ${e.visible ? e.couleur : 'rgba(180,160,113,0.25)'}`, borderRadius: 10, padding: '16px 18px', opacity: e.visible ? 1 : 0.65, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input data-field={`encadres.${i}.titre`} defaultValue={e.titre} style={inp({ flex: 1, minWidth: 220 })} placeholder="Titre de l'encadré" />
                  <ColorSelect value={e.couleur} onChange={v => setEncadreProp(i, { couleur: v })} options={COLORS_ENCADRE} />
                  <button onClick={() => setEncadreProp(i, { visible: !e.visible })}
                    title={e.visible ? 'Cliquer pour le masquer' : 'Cliquer pour l’afficher'}
                    style={{ padding: '9px 16px', borderRadius: 7, fontFamily: MONO, fontSize: 14, cursor: 'pointer', background: e.visible ? 'rgba(80,200,120,0.15)' : 'rgba(200,80,80,0.12)', color: e.visible ? T.green : T.red, border: `1px solid ${e.visible ? 'rgba(80,200,120,0.45)' : 'rgba(200,80,80,0.35)'}`, whiteSpace: 'nowrap' }}>
                    {e.visible ? '● Visible' : '○ Masqué'}
                  </button>
                  <button onClick={() => moveEncadre(i, -1)} disabled={i === 0} title="Monter" style={{ ...btnAdd, marginTop: 0, padding: '9px 13px', opacity: i === 0 ? 0.35 : 1 }}>↑</button>
                  <button onClick={() => moveEncadre(i, 1)} disabled={i === cfg.encadres.length - 1} title="Descendre" style={{ ...btnAdd, marginTop: 0, padding: '9px 13px', opacity: i === cfg.encadres.length - 1 ? 0.35 : 1 }}>↓</button>
                  <button onClick={() => removeEncadre(i)} style={btnDel}>✕</button>
                </div>
                <textarea data-field={`encadres.${i}.texte`} defaultValue={e.texte} rows={4} style={{ ...inp(), resize: 'vertical', lineHeight: 1.6 }} placeholder="Contenu de l'encadré (les retours à la ligne sont conservés)…" />
              </div>
            ))}
            <button onClick={addEncadre} style={btnAdd}>+ Nouvel encadré</button>
            {cfg.blocsSupprimes.length > 0 && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', paddingTop: 14, marginTop: 6, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <span style={{ fontSize: 13, color: T.muted, letterSpacing: 1 }}>BLOCS RETIRÉS :</span>
                {cfg.blocsSupprimes.map(t => (
                  <button key={t} onClick={() => restoreBloc(t)} style={{ ...btnAdd, marginTop: 0, padding: '7px 14px', fontSize: 14 }}>+ Remettre « {BLOCS_SITE[t]} »</button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* TITRES */}
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: '28px 32px' }}>
          <SectionTitle title="TITRES DE LA PAGE" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {([
              ['titres.surtitle',      'Sous-titre au-dessus du titre principal',  cfg.titres.surtitle],
              ['titres.title',         'Titre principal',                           cfg.titres.title],
              ['titres.subtitle',      'Description sous le titre',                 cfg.titres.subtitle],
              ['titres.modules',       'Titre de la section modules',               cfg.titres.modules],
              ['titres.panelEtat',     'Titre panneau — État',                      cfg.titres.panelEtat],
              ['titres.panelRegistre', 'Titre panneau — Notes importantes',         cfg.titres.panelRegistre],
              ['titres.panelPatients', 'Titre panneau — Patients',                  cfg.titres.panelPatients],
            ] as [string, string, string][]).map(([field, label, def]) => (
              <div key={field}>
                <Label>{label}</Label>
                <input data-field={field} defaultValue={def} style={inp()} />
              </div>
            ))}
          </div>
        </div>

        {/* INFORMATION DISPENSAIRE */}
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: '28px 32px' }}>
          <SectionTitle title="INFORMATION DISPENSAIRE" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
              <Label>Libellé — Médecins</Label>
              <input data-field="dispensaire.labelMedecins" defaultValue={cfg.dispensaire.labelMedecins} style={inp({ maxWidth: 320 })} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <Label>Libellé — Risque sanitaire</Label>
                <input data-field="dispensaire.labelRisque" defaultValue={cfg.dispensaire.labelRisque} style={inp()} />
              </div>
              <div>
                <Label>Libellé — Épidémie en cours</Label>
                <input data-field="dispensaire.labelEpidemie" defaultValue={cfg.dispensaire.labelEpidemie} style={inp()} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <Label>Message — Épidémie (non critique)</Label>
                <textarea data-field="dispensaire.alertMessageEpidemie" defaultValue={cfg.dispensaire.alertMessageEpidemie} rows={3} style={{ ...inp(), resize: 'vertical' }} />
              </div>
              <div>
                <Label>Message — Épidémie CRITIQUE</Label>
                <textarea data-field="dispensaire.alertMessageEpidemieCritique" defaultValue={cfg.dispensaire.alertMessageEpidemieCritique} rows={3} style={{ ...inp(), resize: 'vertical' }} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <Label>Message — Risque sanitaire (non critique)</Label>
                <textarea data-field="dispensaire.alertMessageRisque" defaultValue={cfg.dispensaire.alertMessageRisque} rows={3} style={{ ...inp(), resize: 'vertical' }} />
              </div>
              <div>
                <Label>Message — Risque sanitaire CRITIQUE</Label>
                <textarea data-field="dispensaire.alertMessageRisqueCritique" defaultValue={cfg.dispensaire.alertMessageRisqueCritique} rows={3} style={{ ...inp(), resize: 'vertical' }} />
              </div>
            </div>

            <div style={{ fontSize: 13, color: T.muted, lineHeight: 1.6 }}>
              Le nombre de médecins est calculé automatiquement depuis « Direction · Liste des médecins ».
              L'épidémie en cours et le risque sanitaire se sélectionnent depuis « Direction · Alerte Sanitaire »
              (liste déroulante + bouton CRITIQUE), réservé à la direction. Le message affiché à tous dépend du
              type (épidémie / risque sanitaire) et du niveau (normal / critique).
            </div>
          </div>
        </div>

        {/* NOTES IMPORTANTES */}
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: '28px 32px' }}>
          <SectionTitle title="NOTES IMPORTANTES" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {cfg.registre.map((r, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <input data-field={`registre.${i}.heure`} defaultValue={r.heure} style={inp({ width: 110 })} placeholder="08h14" />
                <input data-field={`registre.${i}.msg`}   defaultValue={r.msg}   style={inp({ flex: 1 })}   placeholder="Description" />
                <ColorSelect value={r.dot} onChange={v => setRegistreDot(i, v)} options={COLORS_DOT} />
                <button onClick={() => removeRegistre(i)} style={btnDel}>✕</button>
              </div>
            ))}
            <button onClick={addRegistre} style={btnAdd}>+ Ajouter une entrée</button>
          </div>
        </div>

        {/* PATIENTS EN SALLE */}
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: '28px 32px' }}>
          <SectionTitle title="PATIENTS EN SALLE" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {cfg.patients.map((p, i) => (
              <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <input data-field={`patients.${i}.nom`}  defaultValue={p.nom}  style={inp({ flex: 1 })}   placeholder="Nom du patient" />
                <input data-field={`patients.${i}.etat`} defaultValue={p.etat} style={inp({ width: 160 })} placeholder="État (Stable…)" />
                <ColorSelect value={p.col} onChange={v => setPatientCol(i, v)} options={COLORS_PATIENT} />
                <button onClick={() => removePatient(i)} style={btnDel}>✕</button>
              </div>
            ))}
            <button onClick={addPatient} style={btnAdd}>+ Ajouter un patient</button>
          </div>
        </div>

        {/* STATISTIQUES */}
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: '28px 32px' }}>
          <SectionTitle title="STATISTIQUES (chiffres)" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14 }}>
            {cfg.stats.map((s, i) => (
              <div key={i} style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 10, padding: '16px 18px' }}>
                <div style={{ color: T.muted, fontSize: 13, letterSpacing: 2, marginBottom: 10 }}>{s.label}</div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input data-field={`stats.${i}.val`} defaultValue={s.val} style={inp({ width: 90 })} placeholder="Valeur" />
                  {s.unit && <span style={{ color: T.muted, fontSize: 14 }}>{s.unit}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CITATION */}
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: '28px 32px' }}>
          <SectionTitle title="CITATION" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <Label>Texte</Label>
              <textarea
                data-field="citation.text"
                defaultValue={cfg.citation.text}
                rows={3}
                style={{ ...inp(), resize: 'vertical' }}
                placeholder="Texte de la citation…"
              />
            </div>
            <div>
              <Label>Auteur</Label>
              <input
                data-field="citation.author"
                defaultValue={cfg.citation.author}
                style={inp()}
                placeholder="Ex: Dr. James Herrington, 1889"
              />
            </div>
          </div>
        </div>

        {/* Bouton bas de page */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingBottom: 40 }}>
          <button onClick={save} disabled={saving} style={{ ...btnSave, fontSize: 18, padding: '16px 40px' }}>
            {saving ? 'Sauvegarde…' : '✓ Sauvegarder tout'}
          </button>
        </div>

      </div>
    </div>
  );
}
