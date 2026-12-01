import { z } from 'zod';

export const createCostSchema = z.object({
  orderId: z.string().uuid(),
  category: z.enum(['corpus', 'facades', 'hardware', 'countertop', 'extras', 'production', 'delivery', 'installation', 'other']),
  name: z.string().min(1),
  plannedCost: z.number().min(0).default(0),
  actualCost: z.number().min(0).default(0),
  notes: z.string().optional(),
});

export const updateCostSchema = z.object({
  plannedCost: z.number().min(0).optional(),
  actualCost: z.number().min(0).optional(),
  notes: z.string().optional(),
}).partial();

export const COST_CATEGORY_LABELS: Record<string, string> = {
  corpus: 'Корпус',
  facades: 'Фасады',
  hardware: 'Фурнитура',
  countertop: 'Столешница',
  extras: 'Дополнения',
  production: 'Производство',
  delivery: 'Доставка',
  installation: 'Монтаж',
  other: 'Прочее',
};
