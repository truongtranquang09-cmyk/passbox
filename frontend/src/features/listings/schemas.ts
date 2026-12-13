import { z } from 'zod';
import { parseVnd } from '@/shared/lib/money';
import { CATEGORIES, requiresSerial, type ListingCategory } from './constants';

/** Kiểm tra phía client chỉ để báo sớm; QT02 và mọi giới hạn khác vẫn do server quyết định. */
export const listingSchema = z
  .object({
    category: z.enum(CATEGORIES as [ListingCategory, ...ListingCategory[]], {
      error: 'Vui lòng chọn danh mục',
    }),
    title: z
      .string()
      .trim()
      .min(5, 'Tiêu đề tối thiểu 5 ký tự')
      .max(255, 'Tiêu đề tối đa 255 ký tự'),
    description: z.string().trim(),
    price: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập giá')
      .refine((v) => Number.isInteger(parseVnd(v)), 'Giá không hợp lệ')
      .refine((v) => parseVnd(v) >= 1000, 'Giá tối thiểu 1.000 ₫'),
    wearPercent: z
      .string()
      .trim()
      .regex(/^[0-9]{1,3}$/, 'Nhập số nguyên từ 0 đến 100')
      .refine((v) => Number(v) <= 100, 'Nhập số nguyên từ 0 đến 100'),
    accessories: z
      .string()
      .trim()
      .min(1, 'Vui lòng liệt kê phụ kiện (ghi "Không có" nếu không có)'),
    sizeClass: z.enum(['S', 'M', 'L'], { error: 'Vui lòng chọn kích thước' }),
    serialOrImei: z.string().trim(),
    videoUrls: z.array(z.string()).min(1, 'Cần có video vận hành của sản phẩm'),
    imageUrls: z.array(z.string()),
    location: z.object({ lat: z.number(), lng: z.number() }).nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.location === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['location'],
        message: 'Vui lòng chọn vị trí trên bản đồ',
      });
    }
    if (requiresSerial(v.category) && v.serialOrImei === '') {
      ctx.addIssue({
        code: 'custom',
        path: ['serialOrImei'],
        message: 'Đồ điện tử bắt buộc nhập Serial hoặc IMEI',
      });
    }
  });

export type ListingFormValues = z.infer<typeof listingSchema>;
