import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Enter a valid email address");
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128)
  .regex(/[A-Za-z]/, "Password must contain a letter")
  .regex(/\d/, "Password must contain a number");

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email,
  password,
  organizationName: z.string().trim().min(1).max(120).optional(),
});
export const loginSchema = z.object({ email, password: z.string().min(1, "Password is required") });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ token: z.string().min(10), password });
export const verifyEmailSchema = z.object({ token: z.string().min(10) });
export const acceptInviteSchema = z.object({ token: z.string().min(10), name: z.string().trim().min(1).max(120).optional(), password });
export const switchOrganizationSchema = z.object({ organizationId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid organization id") });
