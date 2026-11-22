// Nếu chưa cấu hình .env, mặc định trỏ về máy ảo Android: http://10.0.2.2:3000
export const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000';