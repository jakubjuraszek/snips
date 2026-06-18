import type { ComponentType } from 'react';
import type { ComponentType as CT, HomeComponent } from '../../data/types';
import { Top10Section } from '../top10/Top10Section';
import { PlaceholderSection } from '../placeholder/PlaceholderSection';

export interface SectionProps {
  component: HomeComponent;
}

const registry: Partial<Record<CT, ComponentType<SectionProps>>> = {
  LARGE_COVERS: Top10Section,
};

export function getSectionRenderer(componentType: CT): ComponentType<SectionProps> {
  return registry[componentType] ?? PlaceholderSection;
}
