import { z } from "zod";

export const setupSchema = z
  .object({
    email: z.email("Enter a valid email address.").max(200),
    password: z.string().min(10, "Use at least 10 characters.").max(200),
    confirm: z.string(),
    pin: z.string().regex(/^\d{4,6}$/, "The PIN must be 4 to 6 digits."),
    childName: z.string().trim().min(1, "Enter your child's first name or a nickname.").max(40),
  })
  .refine((v) => v.password === v.confirm, { message: "The passwords do not match.", path: ["confirm"] });

export const loginSchema = z.object({
  email: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

export const pinSchema = z.object({ pin: z.string().regex(/^\d{4,6}$/) });

export const answerSchema = z.object({
  exerciseId: z.string().min(1).max(120),
  answer: z.string().max(1000),
});

export const itemKeySchema = z.string().regex(/^(vocab|sentence):[A-Za-z0-9-]{1,60}$/);

export const uuidSchema = z.uuid();
export const weekStartSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const testAnswersSchema = z.array(z.string().max(1000)).max(60);
export const testCountSchema = z.coerce.number().int().min(5).max(40);
export const speakingSchema = z.object({
  itemKey: itemKeySchema,
  soundedRight: z.boolean(),
  matched: z.number().int().min(0).max(100).optional(),
  total: z.number().int().min(1).max(100).optional(),
});

// Parent settings (Phase 6).
const currentPassword = z.string().min(1, "Enter your current password.").max(200);
const newPin = z.string().regex(/^\d{4,6}$/, "The PIN must be 4 to 6 digits.");

export const childProfileSchema = z.object({
  childName: z.string().trim().min(1, "Enter your child's first name or a nickname.").max(40),
  timeZone: z.string().max(60),
});

export const changePinSchema = z
  .object({ password: currentPassword, pin: newPin, confirmPin: z.string() })
  .refine((v) => v.pin === v.confirmPin, { message: "The two PINs do not match.", path: ["confirmPin"] });

export const changePasswordSchema = z
  .object({
    current: currentPassword,
    password: z.string().min(10, "Use at least 10 characters.").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The new passwords do not match.", path: ["confirm"] })
  .refine((v) => v.password !== v.current, { message: "Choose a password different from the current one.", path: ["password"] });

/** Destructive actions: the password plus a typed word, so a slip of the finger can't trigger them. */
export function dangerSchema(word: "RESET" | "DELETE") {
  return z.object({
    password: currentPassword,
    confirmWord: z
      .string()
      .trim()
      .refine((v) => v.toUpperCase() === word, { message: `Type ${word} to confirm.` }),
  });
}
