'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

/* Contenu des documents du cabinet : texte enrichi (gras, italique, titres, listes…).
   Stocké dans le champ `contenu` existant sous forme de HTML nettoyé, précédé d'un marqueur.
   Les anciens documents (texte brut, avec éventuellement **gras** / *italique*) restent lisibles. */

export const RICH_MARKER = '<!--rich-->';

const MONO = "'Libre Baskerville', 'Courier New', monospace";

export const RICH_CSS = `
  .rich-doc div, .rich-doc p { margin: 0; }
  .rich-doc p { margin: 0 0 0.6em; }
  .rich-doc h1, .rich-doc h2, .rich-doc h3, .rich-doc h4, .rich-doc h5, .rich-doc h6 { font-size: 1.12em; font-weight: 700; margin: 0.9em 0 0.3em; }
  .rich-doc ul, .rich-doc ol { margin: 0.3em 0 0.6em; padding-left: 1.6em; }
  .rich-doc ul { list-style: disc; } .rich-doc ol { list-style: decimal; }
  .rich-doc hr { border: 0; border-top: 1px solid #8a7a60; margin: 0.8em 0; }
  .rich-doc blockquote { margin: 0.4em 0; padding-left: 1em; border-left: 3px solid #b9a77a; }
  .rich-doc table { border-collapse: collapse; margin: 0.5em 0; }
  .rich-doc td, .rich-doc th { border: 1px solid #8a7a60; padding: 4px 8px; }
  .rich-doc strong, .rich-doc b { font-weight: 700; }
  .rich-doc em, .rich-doc i { font-style: italic; }
  .rich-doc img { display: block; max-width: 100%; height: auto; margin: 0.8em auto; }
`;

/* ── Utilitaires texte ── */
function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inlineMd(escaped: string) {
  return escaped
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`([^`\n]+)`/g, '$1');
}

/* Anciens documents / modèles en texte brut → HTML */
function legacyToHtml(text: string, boldHeadings = false) {
  return text.replace(/\r/g, '').split('\n').map(line => {
    if (!line.trim()) return '<div><br></div>';
    const isHeading = boldHeadings && line.trim().length >= 4 && line === line.toUpperCase() && /[A-ZÀ-Ý]{3}/.test(line) && !/[\[\]•→]/.test(line);
    const html = inlineMd(escapeHtml(line));
    return `<div>${isHeading ? `<strong>${html}</strong>` : html}</div>`;
  }).join('');
}

const MD_DETECT = /(\*\*[^*\n]+\*\*|^#{1,6}\s+\S|^\s*[-*+]\s+\S|^\s*\d+[.)]\s+\S|^\s*(-{3,}|_{3,})\s*$)/m;

/* Collage texte brut (ex. « Copier » de ChatGPT en markdown) → HTML */
function markdownToHtml(text: string) {
  const lines = text.replace(/\r/g, '').split('\n');
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of lines) {
    let m: RegExpMatchArray | null;
    if ((m = raw.match(/^\s*(#{1,6})\s+(.*)$/))) { closeList(); out.push(`<h3>${inlineMd(escapeHtml(m[2]))}</h3>`); continue; }
    if (/^\s*(-{3,}|_{3,})\s*$/.test(raw)) { closeList(); out.push('<hr>'); continue; }
    if ((m = raw.match(/^\s*[-*+]\s+(.*)$/))) {
      if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; }
      out.push(`<li>${inlineMd(escapeHtml(m[1]))}</li>`); continue;
    }
    if ((m = raw.match(/^\s*\d+[.)]\s+(.*)$/))) {
      if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; }
      out.push(`<li>${inlineMd(escapeHtml(m[1]))}</li>`); continue;
    }
    closeList();
    out.push(raw.trim() ? `<div>${inlineMd(escapeHtml(raw))}</div>` : '<div><br></div>');
  }
  closeList();
  return out.join('');
}

function plainTextToHtml(text: string) {
  return text.replace(/\r/g, '').split('\n').map(l => l.trim() ? `<div>${escapeHtml(l)}</div>` : '<div><br></div>').join('');
}

/* ── Images ── seules celles envoyées dans le stockage du site sont conservées */
function imageAutorisee(src: string) {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  return !!base && src.startsWith(`${base}/storage/v1/object/public/`);
}

/* Réduit l'image (1600 px max) et la convertit en JPEG avant l'envoi */
function compresserImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d')!;
      g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);   // transparence → fond blanc
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible')); };
    img.src = url;
  });
}

async function envoyerImage(file: File): Promise<string> {
  const dataUrl = await compresserImage(file);
  const r = await fetch('/api/cabinet/images', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.url) throw new Error(d.error ?? `Erreur ${r.status}`);
  return d.url;
}

/* ── Nettoyage HTML (liste blanche, aucun attribut hormis l'adresse des images du site) ── */
const KEEP = new Set(['P', 'DIV', 'BR', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HR', 'BLOCKQUOTE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'TITLE', 'HEAD', 'SVG', 'CANVAS', 'NOSCRIPT', 'TEMPLATE', 'BUTTON', 'INPUT', 'TEXTAREA', 'SELECT', 'VIDEO', 'AUDIO']);

function cleanChildren(src: Node, dst: Node, doc: Document) {
  src.childNodes.forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) {
      const t = (child.textContent ?? '').replace(/[\r\n]+\s*/g, ' ');
      if (t) dst.appendChild(doc.createTextNode(t));
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (DROP.has(tag)) return;
    if (tag === 'IMG') {
      const src = el.getAttribute('src') ?? '';
      if (imageAutorisee(src)) { const i = doc.createElement('img'); i.setAttribute('src', src); i.setAttribute('alt', ''); dst.appendChild(i); }
      return;
    }

    const st = el.style;
    const fw = (st?.fontWeight ?? '').toLowerCase();
    const weightNum = Number(fw);
    const styleBold   = fw === 'bold' || fw === 'bolder' || (!isNaN(weightNum) && weightNum >= 600);
    const styleNormal = fw === 'normal' || (!isNaN(weightNum) && fw !== '' && weightNum < 600);
    const styleItalic = (st?.fontStyle ?? '').toLowerCase() === 'italic';
    const styleUnder  = (st?.textDecorationLine || st?.textDecoration || '').toLowerCase().includes('underline');

    const isBoldTag   = (tag === 'B' || tag === 'STRONG') && !styleNormal;
    const isItalicTag = tag === 'I' || tag === 'EM';
    const isUnderTag  = tag === 'U';

    let container: Node;
    if (KEEP.has(tag)) {
      container = doc.createElement(tag.toLowerCase());
    } else if (isBoldTag) {
      container = doc.createElement('strong');
    } else if (isItalicTag) {
      container = doc.createElement('em');
    } else if (isUnderTag) {
      container = doc.createElement('u');
    } else {
      container = doc.createDocumentFragment();
    }

    cleanChildren(el, container, doc);

    /* Mise en forme portée par le style en ligne (Google Docs, Word, navigateurs…) */
    let node: Node = container;
    const wrap = (name: string) => { const w = doc.createElement(name); w.appendChild(node); node = w; };
    if (styleBold   && !isBoldTag)   wrap('strong');
    if (styleItalic && !isItalicTag) wrap('em');
    if (styleUnder  && !isUnderTag)  wrap('u');

    dst.appendChild(node);
  });
}

export function sanitizeHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return escapeHtml(html.replace(/<[^>]*>/g, ''));
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const out = parsed.createElement('div');
  cleanChildren(parsed.body, out, parsed);
  return out.innerHTML;
}

/* Valeur stockée → HTML à afficher / éditer */
export function toHtml(value: string): string {
  if (!value) return '';
  if (value.startsWith(RICH_MARKER)) return sanitizeHtml(value.slice(RICH_MARKER.length));
  return legacyToHtml(value);
}

/* Modèle texte → valeur enrichie (titres en MAJUSCULES mis en gras) */
export function templateToRich(text: string): string {
  return RICH_MARKER + legacyToHtml(text, true);
}

export function isRichEmpty(value: string): boolean {
  if (/<img\b/i.test(value)) return false;
  return value.replace(RICH_MARKER, '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === '';
}

export function plainLength(value: string): number {
  return value.replace(RICH_MARKER, '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').length;
}

/* ── Affichage (certificat, aperçu) ── */
export function RichContent({ value, style }: { value: string; style?: React.CSSProperties }) {
  const html = useMemo(() => toHtml(value), [value]);
  return (
    <>
      <style>{RICH_CSS}</style>
      <div className="rich-doc" style={style} dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}

/* ── Éditeur ── */
export function RichEditor({ value, onChange, minHeight = 420, maxHeight, placeholder, images = false, onBusy }: {
  value: string; onChange: (v: string) => void; minHeight?: number | string; maxHeight?: number | string; placeholder?: string;
  /** autorise le collage / glisser-déposer d'images */
  images?: boolean;
  /** vrai tant qu'une image est en cours d'envoi (pour bloquer l'enregistrement) */
  onBusy?: (busy: boolean) => void;
}) {
  const ref  = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);
  const enCours = useRef(0);
  const [envoi, setEnvoi] = useState(false);
  const [erreurImage, setErreurImage] = useState('');

  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (value !== last.current) { el.innerHTML = toHtml(value); last.current = value; }
  }, [value]);

  function emit() {
    const el = ref.current; if (!el) return;
    const v = RICH_MARKER + sanitizeHtml(el.innerHTML);
    last.current = v;
    onChange(v);
  }

  function exec(cmd: string) {
    ref.current?.focus();
    document.execCommand(cmd, false);
    emit();
  }

  function positionCurseur(): Range | null {
    const sel = window.getSelection();
    return sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
  }

  async function ajouterImages(files: File[], position: Range | null) {
    enCours.current += 1; setEnvoi(true); setErreurImage(''); onBusy?.(true);
    try {
      for (const file of files) {
        const url = await envoyerImage(file);
        const el = ref.current; if (!el) return;
        el.focus();
        const sel = window.getSelection();
        if (sel) {
          let r = position;
          if (!r || !el.contains(r.commonAncestorContainer)) { r = document.createRange(); r.selectNodeContents(el); r.collapse(false); }
          sel.removeAllRanges(); sel.addRange(r);
        }
        document.execCommand('insertHTML', false, `<img src="${url}" alt=""><div><br></div>`);
        position = positionCurseur();
        emit();
      }
    } catch (e) {
      setErreurImage(`Image non ajoutée : ${e instanceof Error ? e.message : 'erreur'}`);
    } finally {
      enCours.current -= 1;
      if (enCours.current === 0) { setEnvoi(false); onBusy?.(false); }
    }
  }

  const fichiersImages = (list: FileList) => Array.from(list).filter(f => f.type.startsWith('image/'));

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    if (!images) return;
    const files = fichiersImages(e.dataTransfer.files);
    if (!files.length) return;
    e.preventDefault();
    const position = document.caretRangeFromPoint?.(e.clientX, e.clientY) ?? null;
    ajouterImages(files, position);
  }

  function onPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    // Image seule (capture d'écran, « copier l'image ») : on l'envoie puis on l'affiche
    if (images && !text.trim()) {
      const files = fichiersImages(e.clipboardData.files);
      if (files.length) { ajouterImages(files, positionCurseur()); return; }
    }
    let out: string;
    if (html && /<(b|strong|i|em|u|h[1-6]|ul|ol|li|p|div|br|table|span|img)\b/i.test(html)) out = sanitizeHtml(html);
    else out = MD_DETECT.test(text) ? markdownToHtml(text) : plainTextToHtml(text);
    document.execCommand('insertHTML', false, out);
    emit();
  }

  const btn: React.CSSProperties = { fontFamily: MONO, fontSize: 15, minWidth: 36, padding: '5px 12px', cursor: 'pointer', background: 'rgba(209,183,124,0.10)', color: '#D1B77C', border: '1px solid rgba(209,183,124,0.35)' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <style>{RICH_CSS}</style>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
        <button type="button" title="Gras" onMouseDown={e => { e.preventDefault(); exec('bold'); }} style={{ ...btn, fontWeight: 700 }}>B</button>
        <button type="button" title="Italique" onMouseDown={e => { e.preventDefault(); exec('italic'); }} style={{ ...btn, fontStyle: 'italic' }}>I</button>
        <button type="button" title="Souligné" onMouseDown={e => { e.preventDefault(); exec('underline'); }} style={{ ...btn, textDecoration: 'underline' }}>U</button>
        <button type="button" title="Liste à puces" onMouseDown={e => { e.preventDefault(); exec('insertUnorderedList'); }} style={btn}>• Liste</button>
        <button type="button" title="Retirer la mise en forme de la sélection" onMouseDown={e => { e.preventDefault(); exec('removeFormat'); }} style={btn}>⌫ Format</button>
        <span style={{ fontFamily: MONO, fontSize: 13, color: '#C8BEA5', marginLeft: 4 }}>Collez directement depuis ChatGPT : gras, italique, titres et listes sont conservés.{images ? ' Vous pouvez aussi coller une image.' : ''}</span>
        {envoi && <span style={{ fontFamily: MONO, fontSize: 13, color: '#E8A04C' }}>⏳ Envoi de l’image…</span>}
        {erreurImage && <span style={{ fontFamily: MONO, fontSize: 13, color: '#DF9A88' }}>{erreurImage}</span>}
      </div>
      <div
        ref={ref}
        className="rich-doc"
        contentEditable
        suppressContentEditableWarning
        spellCheck
        data-placeholder={placeholder}
        onInput={emit}
        onBlur={emit}
        onPaste={onPaste}
        onDrop={onDrop}
        style={{ flex: 1, minHeight, maxHeight, background: '#FFFFFF', color: '#1A1A1A', border: '2px solid #C8BEA5', padding: '28px 34px', fontFamily: MONO, fontSize: 15, lineHeight: 1.9, outline: 'none', overflowY: 'auto', boxSizing: 'border-box' }}
      />
    </div>
  );
}
