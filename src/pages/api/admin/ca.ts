import type { APIRoute } from 'astro';
import { createAdminClient } from '../../../lib/supabase';
import { isAdmin } from '../../../lib/admin-auth';
import {
  validerContenu,
  ADMINISTRATEURS_DEFAUT,
  INVITES_PERMANENTS_DEFAUT,
  DIFFUSION_DEFAUT,
  POINTS_DEFAUT,
  type Administrateur,
} from '../../../lib/ca';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

const NUMERO_PRIS = '23505'; // violation de contrainte unique (numero)

// Création d'un CA vierge : numéro suivant, date du jour, composition reprise du CA précédent.
export const POST: APIRoute = async ({ cookies }) => {
  if (!await isAdmin(cookies)) return json({ message: 'Non autorisé' }, 401);

  const supabase = createAdminClient();
  const { data: precedent } = await supabase
    .from('conseils_administration')
    .select('numero, administrateurs, invites_permanents, diffusion')
    .order('numero', { ascending: false })
    .limit(1)
    .maybeSingle();

  const administrateurs: Administrateur[] = (precedent?.administrateurs ?? ADMINISTRATEURS_DEFAUT)
    .map((a: Administrateur) => ({ nom: a.nom, role: a.role, presence: '', pouvoir_a: '' }));

  const aujourdhui = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

  const { data, error } = await supabase
    .from('conseils_administration')
    .insert({
      numero: (precedent?.numero ?? 0) + 1,
      date: aujourdhui,
      lieu: '',
      administrateurs,
      invites_permanents: precedent?.invites_permanents ?? INVITES_PERMANENTS_DEFAUT,
      diffusion: precedent?.diffusion ?? DIFFUSION_DEFAUT,
      points: POINTS_DEFAUT(),
    })
    .select('id')
    .single();

  if (error) {
    const message = error.code === NUMERO_PRIS
      ? 'Un autre CA vient d\'être créé avec ce numéro : rechargez la page.'
      : error.message;
    return json({ message }, error.code === NUMERO_PRIS ? 409 : 500);
  }
  return json({ id: data.id }, 201);
};

export const PUT: APIRoute = async ({ url, request, cookies }) => {
  if (!await isAdmin(cookies)) return json({ message: 'Session expirée : reconnectez-vous.' }, 401);

  const id = url.searchParams.get('id');
  if (!id) return json({ message: 'Identifiant manquant' }, 400);

  const body = await request.json().catch(() => null);
  const { contenu, erreur } = validerContenu(body);
  if (!contenu) return json({ message: erreur }, 400);

  const { data, error } = await createAdminClient()
    .from('conseils_administration')
    .update({ ...contenu, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, updated_at')
    .maybeSingle();

  if (error) {
    if (error.code === NUMERO_PRIS) return json({ message: `Le numéro ${contenu.numero} est déjà utilisé par un autre CA.` }, 409);
    return json({ message: error.message }, 500);
  }
  if (!data) return json({ message: 'CA introuvable' }, 404);
  return json({ ok: true, updated_at: data.updated_at });
};

export const DELETE: APIRoute = async ({ url, cookies }) => {
  if (!await isAdmin(cookies)) return json({ message: 'Non autorisé' }, 401);

  const id = url.searchParams.get('id');
  if (!id) return json({ message: 'Identifiant manquant' }, 400);

  const { error } = await createAdminClient()
    .from('conseils_administration')
    .delete()
    .eq('id', id);

  if (error) return json({ message: error.message }, 500);
  return new Response(null, { status: 204 });
};
