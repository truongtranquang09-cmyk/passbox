import { z } from 'zod';

const phone = z
  .string()
  .regex(/^0[0-9]{9,10}$/, 'Số điện thoại gồm 10 hoặc 11 chữ số, bắt đầu bằng 0');
const password = z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự');

export const loginSchema = z.object({ phone, password });
export type LoginForm = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Vui lòng nhập họ tên'),
  phone,
  password,
  role: z.enum(['USER', 'PARTNER']),
});
export type RegisterForm = z.infer<typeof registerSchema>;
