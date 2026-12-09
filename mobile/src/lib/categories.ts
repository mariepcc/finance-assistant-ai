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
