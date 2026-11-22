import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList } from '@/app/navigation/types';
import { notificationService } from '../services/notificationService';
import { AppNotification } from '../types';
import { colors } from '@/shared/theme/colors';
import { EmptyState } from '@/shared/components';
import { formatDateTime } from '@/shared/utils/format';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

export const NotificationListScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterUnread, setFilterUnread] = useState(false);

  const fetchNotifications = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const data = await notificationService.getNotifications();
      setNotifications(data);
    } catch (err: any) {
      Alert.alert(
        'Lỗi',
        err?.response?.data?.message || err?.message || 'Không thể tải thông báo.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchNotifications();
    }, [])
  );

  const visibleList = useMemo(() => {
    if (!filterUnread) return notifications;
    return notifications.filter((n) => !n.isRead);
  }, [notifications, filterUnread]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const handleNotificationPress = async (item: AppNotification) => {
    if (!item.isRead) {
      try {
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        await notificationService.markAsRead(item.id);
      } catch {
        fetchNotifications(true);
      }
    }
    if (item.meetingRecordId) {
      navigation.navigate('MeetingDetail', {
        meetingId: item.meetingRecordId,
      });
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await notificationService.markAllAsRead();
    } catch (err: any) {
      Alert.alert('Lỗi', 'Không thể đánh dấu tất cả đã đọc.');
      fetchNotifications(true);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await notificationService.deleteNotification(id);
    } catch {
      Alert.alert('Lỗi', 'Không thể xóa thông báo.');
      fetchNotifications(true);
    }
  };

  const renderItem = ({ item }: { item: AppNotification }) => (
    <TouchableOpacity
      style={[styles.card, !item.isRead && styles.cardUnread]}
      activeOpacity={0.75}
      onPress={() => handleNotificationPress(item)}
    >
      <View style={styles.iconWrap}>
        <Ionicons
          name={item.isRead ? 'notifications-outline' : 'notifications'}
          size={20}
          color={item.isRead ? colors.mutedForeground : colors.primary}
        />
        {!item.isRead ? <View style={styles.unreadDot} /> : null}
      </View>

      <View style={styles.body}>
        <Text style={[styles.title, !item.isRead && styles.titleUnread]}>
          {item.title}
        </Text>
        {item.message || item.content ? (
          <Text style={styles.message} numberOfLines={3}>
            {item.message || item.content}
          </Text>
        ) : null}
        <Text style={styles.timeText}>{formatDateTime(item.createdAt)}</Text>
      </View>

      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() => handleDelete(item.id)}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Ionicons name="trash-outline" size={16} color={colors.mutedForeground} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brandTag}>NOTIFICATIONS</Text>
          <Text style={styles.headerTitle}>
            Thông báo {unreadCount > 0 ? `(${unreadCount})` : ''}
          </Text>
        </View>
        {unreadCount > 0 ? (
          <TouchableOpacity style={styles.readAllBtn} onPress={handleMarkAllRead}>
            <Ionicons name="checkmark-done-outline" size={16} color={colors.primary} />
            <Text style={styles.readAllText}>Đọc tất cả</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.pill, !filterUnread && styles.pillActive]}
          onPress={() => setFilterUnread(false)}
        >
          <Text style={[styles.pillText, !filterUnread && styles.pillTextActive]}>
            Tất cả
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.pill, filterUnread && styles.pillActive]}
          onPress={() => setFilterUnread(true)}
        >
          <Text style={[styles.pillText, filterUnread && styles.pillTextActive]}>
            Chưa đọc ({unreadCount})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={visibleList}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchNotifications(true);
              }}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="notifications-off-outline"
              title="Không có thông báo nào"
              description={
                filterUnread
                  ? 'Bạn đã đọc hết tất cả thông báo.'
                  : 'Các thông báo về cuộc họp, biên bản và duyệt chỉnh sửa sẽ hiện ở đây.'
              }
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.popover,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandTag: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 1.2,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.foreground,
    marginTop: 2,
  },
  readAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  readAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.popover,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedForeground,
  },
  pillTextActive: {
    color: colors.primaryForeground,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.popover,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  cardUnread: {
    backgroundColor: '#F5FAFF',
    borderColor: '#BFDBFE',
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.error,
  },
  body: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
  },
  titleUnread: {
    fontWeight: '700',
  },
  message: {
    fontSize: 13,
    color: colors.mutedForeground,
    marginTop: 3,
    lineHeight: 18,
  },
  timeText: {
    fontSize: 11,
    color: colors.mutedForeground,
    marginTop: 6,
  },
  deleteBtn: {
    padding: 4,
  },
});
