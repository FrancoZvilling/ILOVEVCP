import React from 'react';
import {
  Utensils,
  Bed,
  Compass,
  Sparkles,
  Wine,
  Laptop,
  Shirt,
  ShoppingBag,
  Wrench,
  HeartPulse,
  Car,
  Home as HomeIcon,
  Dumbbell,
  Coffee,
  Scissors,
  Tag
} from 'lucide-react';

export const CATEGORY_ICON_OPTIONS = [
  { name: 'Laptop', label: 'Tecnología' },
  { name: 'Shirt', label: 'Indumentaria' },
  { name: 'ShoppingBag', label: 'Comercios' },
  { name: 'Wrench', label: 'Servicios' },
  { name: 'HeartPulse', label: 'Salud' },
  { name: 'Car', label: 'Automotor' },
  { name: 'Home', label: 'Hogar' },
  { name: 'Dumbbell', label: 'Deportes' },
  { name: 'Coffee', label: 'Café / Helados' },
  { name: 'Scissors', label: 'Estética' },
  { name: 'Utensils', label: 'Gastronomía' },
  { name: 'Bed', label: 'Alojamiento' },
  { name: 'Compass', label: 'Turismo' },
  { name: 'Wine', label: 'Nocturno' },
  { name: 'Sparkles', label: 'Bienestar' },
  { name: 'Tag', label: 'General' }
];

const ICON_MAP = {
  Utensils,
  Bed,
  Compass,
  Sparkles,
  Wine,
  Laptop,
  Shirt,
  ShoppingBag,
  Wrench,
  HeartPulse,
  Car,
  Home: HomeIcon,
  Dumbbell,
  Coffee,
  Scissors,
  Tag
};

export function renderCategoryIcon(iconName, className = 'w-4 h-4') {
  const IconComp = ICON_MAP[iconName] || Tag;
  return <IconComp className={className} />;
}

/**
 * Sugiere automáticamente un ícono acorde al nombre del rubro propuesto.
 */
export function guessCategoryIconName(rawName = '') {
  const text = String(rawName || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (/(informatic|tecnolog|compu|software|app|celu|electron)/.test(text)) return 'Laptop';
  if (/(indument|ropa|moda|calzado|zapato|vestiment|lenceria)/.test(text)) return 'Shirt';
  if (/(tienda|comercio|regal|bazar|librer|jugueter|shopping|ferreter)/.test(text)) return 'ShoppingBag';
  if (/(servici|reparac|taller|plomer|electric|tecnico|construc)/.test(text)) return 'Wrench';
  if (/(salud|farmac|medic|odont|clinica|optica|veterin)/.test(text)) return 'HeartPulse';
  if (/(auto|rent|moto|vehic|lavadero|gomer)/.test(text)) return 'Car';
  if (/(hogar|deco|muebl|inmobil|jardin)/.test(text)) return 'Home';
  if (/(deport|gym|gimnasio|fitness|padel|futbol|bici)/.test(text)) return 'Dumbbell';
  if (/(cafe|helad|panader|pastel|dulce|alfajor)/.test(text)) return 'Coffee';
  if (/(peluquer|barber|estetic|uñas|unas|belleza)/.test(text)) return 'Scissors';
  if (/(gastron|restaur|parrill|pizza|comida|bar)/.test(text)) return 'Utensils';
  if (/(hotel|caban|aloj|hostel|posada)/.test(text)) return 'Bed';
  if (/(turism|excurs|paseo|aventur|viaje)/.test(text)) return 'Compass';
  if (/(noche|nocturn|boliche|pub|teatro|show)/.test(text)) return 'Wine';
  if (/(spa|bienestar|masaj|yoga)/.test(text)) return 'Sparkles';
  return 'Tag';
}

export function slugifyCategoryId(rawName = '') {
  return String(rawName || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
