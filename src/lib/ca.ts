// Conseils d'administration : types, valeurs par défaut et validation.
// La structure suit le modèle de compte rendu Saindo_CR_CA_TEMPLATE.docx :
// présences et quorum, invités, diffusion, ordre du jour (dont découlent le relevé
// de décisions et les minutes), agenda.

export type Presence = '' | 'present' | 'excuse' | 'pouvoir';

export type Administrateur = {
  nom: string;
  role: string;
  presence: Presence;
  pouvoir_a: string; // nom de l'administrateur qui porte le pouvoir
};

export type AutreInvite = { nom: string; objet: string };

export type Point = {
  titre: string;
  contexte: string;
  questions: string; // une question ouverte par ligne
  actions: string;   // une action urgente par ligne
  decision: string;
  qui: string;
};

export type Echeance = { date: string; lieu: string; libelle: string };

export type Statut = 'brouillon' | 'valide';

export type ConseilAdministration = {
  id: string;
  numero: number;
  date: string;
  lieu: string;
  statut: Statut;
  administrateurs: Administrateur[];
  invites_permanents: string[];
  autres_invites: AutreInvite[];
  diffusion: string[];
  points: Point[];
  agenda: Echeance[];
  created_at: string;
  updated_at: string;
};

export type ContenuCA = Omit<ConseilAdministration, 'id' | 'created_at' | 'updated_at'>;

export const STATUTS: Record<Statut, string> = {
  brouillon: 'Brouillon',
  valide: 'Approuvé',
};

// Composition reprise du modèle ; un nouveau CA reprend plutôt celle du CA précédent.
export const ADMINISTRATEURS_DEFAUT: Administrateur[] = [
  { nom: 'Thomas Glatt',   role: 'président', presence: '', pouvoir_a: '' },
  { nom: 'Eric Belvaux',   role: 'trésorier', presence: '', pouvoir_a: '' },
  { nom: 'Spyros Lacombe', role: '',          presence: '', pouvoir_a: '' },
];
export const INVITES_PERMANENTS_DEFAUT = ['Marie Michel', 'Camille Chapin'];
export const DIFFUSION_DEFAUT = ['CA'];

export function pointVide(titre = ''): Point {
  return { titre, contexte: '', questions: '', actions: '', decision: '', qui: '' };
}

export const POINTS_DEFAUT = (): Point[] => [
  pointVide('Approbation du CR précédent'),
  pointVide('Divers'),
];

export function numeroAffiche(numero: number) {
  return String(numero).padStart(2, '0');
}

// Quorum : administrateurs présents ou représentés (pouvoir donné à un administrateur
// présent), à la majorité absolue des administrateurs.
export function quorum(administrateurs: Administrateur[]) {
  const presents = new Set(
    administrateurs.filter(a => a.presence === 'present').map(a => a.nom.trim()),
  );
  const representes = administrateurs.filter(
    a => a.presence === 'pouvoir' && presents.has(a.pouvoir_a.trim()),
  ).length;
  const total = administrateurs.length;
  const compte = presents.size + representes;
  const requis = Math.floor(total / 2) + 1;
  return { compte, total, requis, atteint: total > 0 && compte >= requis };
}

export function lignes(texte: string) {
  return texte.split('\n').map(l => l.trim()).filter(Boolean);
}

export function fmtDateLongue(iso: string) {
  if (!iso) return '';
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris',
  });
}

export function fmtDateCourte(iso: string) {
  if (!iso) return '';
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Paris',
  });
}

// ---------------------------------------------------------------------------
// Validation du corps envoyé par l'éditeur
// ---------------------------------------------------------------------------

const MAX_COURT = 300;
const MAX_LONG = 20000;
const MAX_ELEMENTS = 60;
const PRESENCES: Presence[] = ['', 'present', 'excuse', 'pouvoir'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function txt(v: unknown, max = MAX_COURT): string {
  if (typeof v !== 'string') return '';
  return v.replace(/\r\n?/g, '\n').trim().slice(0, max);
}

function liste<T>(v: unknown, map: (x: any) => T): T[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, MAX_ELEMENTS).map(map);
}

export function validerContenu(body: any): { contenu?: ContenuCA; erreur?: string } {
  if (!body || typeof body !== 'object') return { erreur: 'Corps de requête invalide' };

  const numero = Number(body.numero);
  if (!Number.isInteger(numero) || numero <= 0) return { erreur: 'Le numéro du CA doit être un entier positif' };

  const date = txt(body.date, 10);
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) return { erreur: 'Date du CA invalide' };

  const statut: Statut = body.statut === 'valide' ? 'valide' : 'brouillon';

  const administrateurs = liste<Administrateur>(body.administrateurs, a => {
    const presence = PRESENCES.includes(a?.presence) ? a.presence : '';
    return {
      nom: txt(a?.nom),
      role: txt(a?.role),
      presence,
      pouvoir_a: presence === 'pouvoir' ? txt(a?.pouvoir_a) : '',
    };
  }).filter(a => a.nom);

  const points = liste<Point>(body.points, p => ({
    titre: txt(p?.titre),
    contexte: txt(p?.contexte, MAX_LONG),
    questions: txt(p?.questions, MAX_LONG),
    actions: txt(p?.actions, MAX_LONG),
    decision: txt(p?.decision, MAX_LONG),
    qui: txt(p?.qui),
  })).filter(p => p.titre || p.contexte || p.decision);
  if (points.some(p => !p.titre)) return { erreur: 'Chaque point de l\'ordre du jour doit avoir un titre' };

  const agenda = liste<Echeance>(body.agenda, e => ({
    date: DATE_RE.test(txt(e?.date, 10)) ? txt(e?.date, 10) : '',
    lieu: txt(e?.lieu),
    libelle: txt(e?.libelle),
  })).filter(e => e.date || e.libelle);

  return {
    contenu: {
      numero,
      date,
      lieu: txt(body.lieu),
      statut,
      administrateurs,
      invites_permanents: liste(body.invites_permanents, n => txt(n)).filter(Boolean),
      autres_invites: liste<AutreInvite>(body.autres_invites, i => ({ nom: txt(i?.nom), objet: txt(i?.objet) })).filter(i => i.nom),
      diffusion: liste(body.diffusion, d => txt(d)).filter(Boolean),
      points,
      agenda,
    },
  };
}
