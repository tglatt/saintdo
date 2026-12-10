import { createAdminClient, fetchAll } from './supabase';

// Tout membre est inscrit à la newsletter : son adresse est ajoutée à
// `newsletter_inscriptions`, d'où l'export quotidien l'envoie à Brevo.
// Une adresse déjà présente est laissée telle quelle (son état d'export est conservé) ;
// une personne désinscrite dans Brevo le reste, l'export ne la réabonne pas.
// Appelé après chaque synchronisation HelloAsso et avant chaque export vers Brevo,
// ce qui couvre aussi les membres saisis à la main dans l'admin.
export async function inscrireMembresNewsletter(
  supabase: ReturnType<typeof createAdminClient> = createAdminClient(),
): Promise<{ error: string | null }> {
  let membres: { email: string | null }[];
  try {
    membres = await fetchAll(() => supabase.from('membres').select('email').order('id'));
  } catch (err: any) {
    return { error: err?.message ?? String(err) };
  }

  const emails = [...new Set(
    membres.map(m => m.email?.trim().toLowerCase()).filter((e): e is string => !!e),
  )];

  for (let i = 0; i < emails.length; i += 500) {
    const { error } = await supabase
      .from('newsletter_inscriptions')
      .upsert(emails.slice(i, i + 500).map(email => ({ email })), { onConflict: 'email', ignoreDuplicates: true });
    if (error) return { error: error.message };
  }
  return { error: null };
}
