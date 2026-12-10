import { z } from "zod";

import { CURRENCY_CODES, type CurrencyCode } from "./currency.js";

export const USER_ROLES = ["USER", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LANGUAGES = ["ja", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

export const THEMES = ["light", "dark", "auto"] as const;
export type Theme = (typeof THEMES)[number];

export const signupSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    // bcrypt only uses the first 72 bytes; reject longer input instead of silently truncating
    .max(72, "Password must be 72 characters or less"),
  name: z.string().trim().min(1, "Name is required").max(50, "Name must be 50 characters or less"),
  // Profile settings are optional at sign-up; the database supplies the defaults.
  language: z.enum(LANGUAGES).optional(),
  mainCurrency: z.enum(CURRENCY_CODES).optional(),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

/** The user as the API exposes it. The password hash is NEVER part of this. */
export type User = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  language: Language;
  mainCurrency: CurrencyCode;
  /** First day of the user's budget month (e.g. payday the 25th). */
  monthStartDay: number;
  theme: Theme;
  createdAt: string;
};
