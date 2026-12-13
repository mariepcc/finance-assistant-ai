import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { Category } from './types';

export type CategoryIconName = ComponentProps<typeof Ionicons>['name'];

export function categoryIcon(c: Category | undefined): CategoryIconName {
  return c?.icon && c.icon in Ionicons.glyphMap ? (c.icon as CategoryIconName) : 'pricetag-outline';
}

export function categoryLabel(category: Category | undefined, byId: Map<string, Category>): string {
  if (!category) return 'Kategoria';
  const parent = category.parent_id ? byId.get(category.parent_id) : undefined;
  return parent ? `${parent.name} · ${category.name}` : category.name;
}

export function joinLabel(category: string, subcategory: string | null): string {
  return subcategory ? `${category} · ${subcategory}` : category;
}

const POPULARITY = [
  'Jedzenie',
  'Spożywcze',
  'Restauracje',
  'Kawiarnie',
  'Zamówienia online',
  'Zakupy',
  'Drogeria',
  'Ubrania',
  'Elektronika',
  'Inne zakupy',
  'Transport',
  'Komunikacja miejska',
  'Paliwo',
  'Taksówki',
  'Rachunki',
  'Prąd i gaz',
  'Internet i telefon',
  'Subskrypcje',
  'Woda i ogrzewanie',
  'Ubezpieczenia',
  'Mieszkanie',
  'Czynsz',
  'Wyposażenie',
  'Remonty',
  'Rozrywka',
  'Streaming',
  'Kino',
  'Koncerty',
  'Książki',
  'Gry',
  'Kultura',
  'Zdrowie',
  'Apteka',
  'Lekarz',
  'Sport',
  'Podróże',
  'Przejazdy',
  'Noclegi',
  'Atrakcje',
  'Wynagrodzenie',
  'Inne przychody',
  'Inne',
];

function popularityRank(c: Category): number {
  const i = POPULARITY.indexOf(c.name);
  return i === -1 ? POPULARITY.length - 1 : i;
}

export function byPopularity(list: Category[]): Category[] {
  return [...list].sort((a, b) => popularityRank(a) - popularityRank(b));
}
