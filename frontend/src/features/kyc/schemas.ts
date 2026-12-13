import { z } from 'zod';

export const kycSchema = z.object({
  cccdNumber: z.string().regex(/^[0-9]{12}$/, 'Số CCCD gồm đúng 12 chữ số'),
  phone: z.string().regex(/^0[0-9]{9,10}$/, 'Số điện thoại gồm 10 hoặc 11 chữ số, bắt đầu bằng 0'),
});
export type KycForm = z.infer<typeof kycSchema>;
