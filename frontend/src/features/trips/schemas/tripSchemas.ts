import { z } from 'zod';

/**
 * Validaciones alineadas con CreateTripRequestValidator (Backend .NET 10)
 */
export const createTripFormSchema = z.object({
  unitId: z.string().trim().min(1, 'Selecciona una unidad activa.'),
  operatorId: z.string().trim().min(1, 'Selecciona un operador activo.'),
  routeId: z.string().trim().min(1, 'Selecciona un corredor autorizado.'),
  scheduledStartLocal: z
    .string()
    .trim()
    .min(1, 'La fecha y hora programada son obligatorias.')
    .refine((val) => !Number.isNaN(new Date(val).getTime()), {
      message: 'Ingresa una fecha y hora válida.',
    }),
  notes: z.string().max(500, 'Las notas no deben exceder 500 caracteres.'),
});

export type CreateTripFormValues = z.infer<typeof createTripFormSchema>;
