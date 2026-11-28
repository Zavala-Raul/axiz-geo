import { z } from 'zod';

/**
 * Validaciones alineadas 1:1 con CatalogValidators.cs (FluentValidation en Backend .NET 10)
 */
export const unitFormSchema = z.object({
  economicNumber: z
    .string()
    .trim()
    .min(1, 'El número económico es obligatorio.')
    .max(32, 'Máximo 32 caracteres.'),
  plates: z
    .string()
    .trim()
    .min(1, 'Las placas son obligatorias.')
    .max(20, 'Máximo 20 caracteres.'),
  brand: z
    .string()
    .trim()
    .min(1, 'La marca es obligatoria.')
    .max(64, 'Máximo 64 caracteres.'),
  model: z
    .string()
    .trim()
    .min(1, 'El modelo es obligatorio.')
    .max(64, 'Máximo 64 caracteres.'),
  year: z
    .number({ message: 'Ingresa un año numérico válido.' })
    .int('El año debe ser entero.')
    .min(1990, 'El año debe estar entre 1990 y 2035.')
    .max(2035, 'El año debe estar entre 1990 y 2035.'),
  heightMetersInput: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val) return true;
        const n = Number(val);
        return Number.isFinite(n) && n >= 2.0 && n <= 6.0;
      },
      { message: 'La altura debe estar entre 2.0 y 6.0 metros.' },
    ),
  weightTonsInput: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val) return true;
        const n = Number(val);
        return Number.isFinite(n) && n >= 1.0 && n <= 80.0;
      },
      { message: 'El peso debe estar entre 1.0 y 80.0 toneladas.' },
    ),
  isActive: z.boolean(),
});

export type UnitFormValues = z.infer<typeof unitFormSchema>;

export const createOperatorFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'El nombre completo es obligatorio.')
    .max(150, 'Máximo 150 caracteres.'),
  licenseNumber: z
    .string()
    .trim()
    .min(1, 'El número de licencia federal es obligatorio.')
    .max(40, 'Máximo 40 caracteres.'),
  phone: z
    .string()
    .trim()
    .min(1, 'El teléfono es obligatorio.')
    .max(30, 'Máximo 30 caracteres.'),
  email: z
    .string()
    .trim()
    .min(1, 'El correo electrónico es obligatorio.')
    .email('El formato del correo electrónico no es válido.')
    .max(256, 'Máximo 256 caracteres.'),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .regex(/[A-Z]/, 'Debe incluir al menos una letra mayúscula.')
    .regex(/[a-z]/, 'Debe incluir al menos una letra minúscula.')
    .regex(/[0-9]/, 'Debe incluir al menos un dígito.')
    .regex(/[^a-zA-Z0-9]/, 'Debe incluir al menos un carácter especial (ej. !@#).'),
});

export type CreateOperatorFormValues = z.infer<typeof createOperatorFormSchema>;

export const updateOperatorFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'El nombre completo es obligatorio.')
    .max(150, 'Máximo 150 caracteres.'),
  licenseNumber: z
    .string()
    .trim()
    .min(1, 'El número de licencia federal es obligatorio.')
    .max(40, 'Máximo 40 caracteres.'),
  phone: z
    .string()
    .trim()
    .min(1, 'El teléfono es obligatorio.')
    .max(30, 'Máximo 30 caracteres.'),
  isActive: z.boolean(),
});

export type UpdateOperatorFormValues = z.infer<typeof updateOperatorFormSchema>;
