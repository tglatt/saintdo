-- Conseils d'administration (page /admin/ca) : un enregistrement par CA, structuré
-- comme le modèle de compte rendu (Saindo_CR_CA_TEMPLATE.docx).
-- À exécuter une fois dans Supabase → SQL Editor.
--
-- administrateurs    : [{ nom, role, presence: '' | 'present' | 'excuse' | 'pouvoir', pouvoir_a }]
-- invites_permanents : [nom]
-- autres_invites     : [{ nom, objet }]
-- diffusion          : [libellé]
-- points             : ordre du jour, dans l'ordre :
--                      [{ titre, contexte, questions, actions, decision, qui }]
--                      (questions et actions : une par ligne)
-- agenda             : [{ date (AAAA-MM-JJ), lieu, libelle }]

create table if not exists public.conseils_administration (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique check (numero > 0),
  date date not null,
  lieu text not null default '',
  statut text not null default 'brouillon' check (statut in ('brouillon', 'valide')),
  administrateurs jsonb not null default '[]'::jsonb,
  invites_permanents jsonb not null default '[]'::jsonb,
  autres_invites jsonb not null default '[]'::jsonb,
  diffusion jsonb not null default '[]'::jsonb,
  points jsonb not null default '[]'::jsonb,
  agenda jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Aucune politique : la table n'est accessible qu'avec la clé service role (routes API).
alter table public.conseils_administration enable row level security;
