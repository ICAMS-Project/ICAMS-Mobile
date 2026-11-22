export const formatSeconds = (totalSeconds?: number | null): string => {
  if (!totalSeconds || Number.isNaN(totalSeconds) || totalSeconds < 0) return '00:00';
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const parseServerDate = (dateStr?: string | null): Date | null => {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return null;

    const now = new Date();
    const diff = d.getTime() - now.getTime();

    // Nếu thời gian ở tương lai
    if (diff > 0) {
      // Nếu chỉ lệch nhẹ dưới 2 phút (chênh lệch đồng hồ client/server nhỏ)
      if (diff < 2 * 60 * 1000) {
        return now;
      }
      // Nếu lệch nhiều giờ (phổ biến nhất là server lưu giờ local UTC+7 nhưng gắn đuôi 'Z' thành UTC)
      const tzOffsetMs = now.getTimezoneOffset() * 60 * 1000;
      const adjusted = new Date(d.getTime() + tzOffsetMs);
      if (adjusted.getTime() <= now.getTime()) {
        return adjusted;
      }
      return now;
    }

    return d;
  } catch {
    return null;
  }
};

export const formatDate = (dateStr?: string | null): string => {
  if (!dateStr) return 'Chưa xác định';
  const d = parseServerDate(dateStr);
  if (!d) return dateStr;
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

export const formatDateTime = (dateStr?: string | null): string => {
  if (!dateStr) return 'Chưa xác định';
  const d = parseServerDate(dateStr);
  if (!d) return dateStr;
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatRelativeTime = (dateStr?: string | null): string => {
  if (!dateStr) return 'Gần đây';
  const d = parseServerDate(dateStr);
  if (!d) return 'Gần đây';

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  if (diffMs <= 60 * 1000) return 'Vừa xong';

  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffMin < 60) return `${diffMin} phút trước`;
  if (diffHour < 24) return `${diffHour} giờ trước`;
  if (diffDay === 1) return 'Hôm qua';
  if (diffDay < 30) return `${diffDay} ngày trước`;
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const formatBytes = (bytes?: number | null): string => {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

/**
 * Trích xuất mảng dữ liệu an toàn từ nhiều dạng response của Backend
 */
export const extractList = <T = any>(res: any): T[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.items)) return res.items;
  if (Array.isArray(res.meetingUsers)) return res.meetingUsers;
  if (Array.isArray(res.users)) return res.users;
  if (Array.isArray(res.profiles)) return res.profiles;
  if (Array.isArray(res.results)) return res.results;
  if (res.data && typeof res.data === 'object') {
    if (Array.isArray(res.data.items)) return res.data.items;
    if (Array.isArray(res.data.data)) return res.data.data;
    if (Array.isArray(res.data.meetingUsers)) return res.data.meetingUsers;
    if (Array.isArray(res.data.users)) return res.data.users;
  }
  return [];
};

export const extractItem = <T = any>(res: any): T => {
  if (!res) return res;
  if (res.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
    return res.data;
  }
  return res;
};
