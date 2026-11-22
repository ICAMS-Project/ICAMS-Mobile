import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Storage adapter hỗ trợ đa nền tảng:
 * - Trên thiết bị thật/máy ảo (Android, iOS): Dùng SecureStore mã hóa an toàn phần cứng (Keystore/Keychain).
 * - Trên Web trình duyệt: Dùng localStorage để không bị lỗi 'getValueWithKeyAsync is not a function'.
 */
export const storage = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage.getItem(key);
        }
        return null;
      } catch (e) {
        return null;
      }
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch (e) {
      console.warn(`Lỗi đọc key ${key} từ SecureStore:`, e);
      return null;
    }
  },

  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value);
        }
      } catch (e) {
        console.warn(`Lỗi lưu key ${key} vào localStorage:`, e);
      }
      return;
    }
    try {
      await SecureStore.setItemAsync(key, value);
    } catch (e) {
      console.warn(`Lỗi lưu key ${key} vào SecureStore:`, e);
    }
  },

  deleteItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key);
        }
      } catch (e) {
        console.warn(`Lỗi xóa key ${key} khỏi localStorage:`, e);
      }
      return;
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch (e) {
      console.warn(`Lỗi xóa key ${key} khỏi SecureStore:`, e);
    }
  },
};
