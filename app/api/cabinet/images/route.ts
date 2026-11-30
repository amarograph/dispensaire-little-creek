import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { requireCabinetActor } from '@/lib/redm-api-auth';

/* POST { dataUrl } — enregistre une image collée dans un document du Cabinet et renvoie son adresse. */
export async function POST(req: NextRequest) {
  const ctx = await requireCabinetActor();
  if (!ctx) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const m = typeof body.dataUrl === 'string' ? body.dataUrl.match(/^data:image\/jpeg;base64,(.+)$/) : null;
  if (!m) return NextResponse.json({ error: 'Image invalide' }, { status: 400 });

  const buffer = Buffer.from(m[1], 'base64');
  if (buffer.byteLength > 4 * 1024 * 1024) return NextResponse.json({ error: 'Image trop lourde (max 4 Mo)' }, { status: 413 });

  // Nom aléatoire : l'adresse de l'image ne doit pas pouvoir être devinée
  const filename = `cabinet_${crypto.randomUUID()}.jpg`;
  const db = await createServiceClient();
  const { error } = await db.storage.from('portraits').upload(filename, buffer, { contentType: 'image/jpeg' });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ url: db.storage.from('portraits').getPublicUrl(filename).data.publicUrl });
}
