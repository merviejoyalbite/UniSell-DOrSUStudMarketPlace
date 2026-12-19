import React from 'react';
import {
  BookOpen,
  Shirt,
  Cpu,
  BedDouble,
  Utensils,
  Tag,
  LayoutGrid,
} from 'lucide-react';
import type { Category } from '../types';

export function getCategoryStyle(category: Category): { color: string; tint: string } {
  switch (category) {
    case 'Textbooks':
      return { color: 'var(--cat-textbooks-c)', tint: 'var(--cat-textbooks-t)' };
    case 'Uniforms':
      return { color: 'var(--cat-uniforms-c)', tint: 'var(--cat-uniforms-t)' };
    case 'Gadgets':
      return { color: 'var(--cat-gadgets-c)', tint: 'var(--cat-gadgets-t)' };
    case 'Dorm Items':
      return { color: 'var(--cat-dorm-c)', tint: 'var(--cat-dorm-t)' };
    case 'Food':
      return { color: 'var(--cat-food-c)', tint: 'var(--cat-food-t)' };
    default:
      return { color: 'var(--cat-others-c)', tint: 'var(--cat-others-t)' };
  }
}

export function CategoryIcon({
  category,
  size = 16,
}: {
  category: Category | 'All';
  size?: number;
}) {
  switch (category) {
    case 'All':
      return <LayoutGrid size={size} />;
    case 'Textbooks':
      return <BookOpen size={size} />;
    case 'Uniforms':
      return <Shirt size={size} />;
    case 'Gadgets':
      return <Cpu size={size} />;
    case 'Dorm Items':
      return <BedDouble size={size} />;
    case 'Food':
      return <Utensils size={size} />;
    default:
      return <Tag size={size} />;
  }
}

export const CATEGORY_OPTIONS: readonly (Category | 'All')[] = [
  'All',
  'Textbooks',
  'Uniforms',
  'Gadgets',
  'Dorm Items',
  'Food',
  'Others',
];
