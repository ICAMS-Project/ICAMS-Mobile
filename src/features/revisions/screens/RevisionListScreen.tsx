import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useFocusEffect, useRoute } from '@react-navigation/native';
import { AppStackParamList } from '@/app/navigation/types';
import { revisionService } from '../services/revisionService';
import { RequestRevision } from '../types';
import { colors } from '@/shared/theme/colors';
import { Badge, BadgeVariant, EmptyState, ScreenHeader } from '@/shared/components';
import { formatDateTime } from '@/shared/utils/format';

type RouteProps = RouteProp<AppStackParamList, 'RevisionList'>;

export const RevisionListScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const meetingRecordId = route.params?.meetingRecordId;
  const meetingTitle = route.params?.meetingTitle;

  const [revisions, setRevisions] = useState<RequestRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [newReason, setNewReason] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchRevisions = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const data = await revisionService.getRevisions(
        meetingRecordId ? { meetingRecordId } : undefined
      );
      setRevisions(data);
    } catch (err: any) {
      Alert.alert(
        'Lỗi',
        err?.response?.data?.message || err?.message || 'Không thể tải danh sách yêu cầu chỉnh sửa.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchRevisions();
    }, [meetingRecordId])
  );

  const filteredList = useMemo(() => {
    if (statusFilter === 'all') return revisions;
    return revisions.filter((r) => (r.status || 'pending').toLowerCase() === statusFilter);
  }, [revisions, statusFilter]);

  const handleUpdateStatus = async (id: string, status: 'approved' | 'rejected') => {
    setBusyId(id);
    try {
      await revisionService.updateRevision(id, { status });
      await fetchRevisions(true);
    } catch (err: any) {
      Alert.alert(
        'Thao tác thất bại',
        err?.response?.data?.message || err?.message || 'Bạn không có quyền duyệt yêu cầu này.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async () => {
    if (!newContent.trim()) {
      Alert.alert('Thiếu nội dung', 'Vui lòng nhập nội dung cần chỉnh sửa.');
      return;
    }
    setCreating(true);
    try {
      await revisionService.createRevision({
        meetingRecordId,
        content: newContent.trim(),
        status: 'pending',
      });
      setModalVisible(false);
      setNewContent('');
      setNewReason('');
      fetchRevisions(true);
    } catch (err: any) {
      Alert.alert(
        'Lỗi',
        err?.response?.data?.message || err?.message || 'Không thể tạo phiếu yêu cầu.'
      );
    } finally {
      setCreating(false);
    }
  };

  const getStatusBadge = (status?: string): { label: string; variant: BadgeVariant } => {
    switch ((status || 'pending').toLowerCase()) {
      case 'approved':
        return { label: 'Đã duyệt', variant: 'success' };
      case 'completed':
        return { label: 'Hoàn tất', variant: 'success' };
      case 'rejected':
        return { label: 'Từ chối', variant: 'danger' };
      default:
        return { label: 'Chờ duyệt', variant: 'warning' };
    }
  };

  const renderItem = ({ item }: { item: RequestRevision }) => {
    const badge = getStatusBadge(item.status);
    const isPending = (item.status || 'pending').toLowerCase() === 'pending';

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.meetingName} numberOfLines={1}>
            {item.meetingRecord?.title || item.title || 'Yêu cầu chỉnh sửa biên bản'}
          </Text>
          <Badge label={badge.label} variant={badge.variant} />
        </View>

        <Text style={styles.contentText}>{item.content}</Text>
        {item.reason ? <Text style={styles.reasonText}>Lý do: {item.reason}</Text> : null}

        <View style={styles.metaRow}>
          <Text style={styles.metaText}>
            Chủ trì: {item.manager?.fullName || item.manager?.email || 'Chủ trì'} • Thư ký:{' '}
            {item.secretary?.fullName || item.secretary?.email || 'Thư ký'}
          </Text>
          <Text style={styles.metaText}>{formatDateTime(item.createdAt)}</Text>
        </View>

        {isPending ? (
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.rejectBtn}
              onPress={() => handleUpdateStatus(item.id, 'rejected')}
              disabled={busyId === item.id}
            >
              <Text style={styles.rejectText}>Từ chối</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.approveBtn}
              onPress={() => handleUpdateStatus(item.id, 'approved')}
              disabled={busyId === item.id}
            >
              {busyId === item.id ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.approveText}>Phê duyệt</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Yêu cầu chỉnh sửa"
        subtitle={meetingTitle || 'Quản lý phiếu chỉnh sửa biên bản'}
        showBack
        rightAction={
          <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
            <Ionicons name="add" size={20} color={colors.primaryForeground} />
          </TouchableOpacity>
        }
      />

      {/* Status Filter */}
      <View style={styles.filterRow}>
        {(
          [
            { key: 'all', label: 'Tất cả' },
            { key: 'pending', label: 'Chờ duyệt' },
            { key: 'approved', label: 'Đã duyệt' },
            { key: 'rejected', label: 'Từ chối' },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => setStatusFilter(tab.key)}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{tab.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchRevisions(true);
              }}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title="Chưa có yêu cầu chỉnh sửa"
              description="Các phiếu đề xuất chỉnh sửa biên bản cuộc họp sẽ hiển thị tại đây."
            />
          }
        />
      )}

      {/* Modal tạo yêu cầu */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tạo yêu cầu chỉnh sửa</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Nội dung cần chỉnh sửa *</Text>
            <TextInput
              style={[styles.modalInput, styles.textArea]}
              placeholder="Mô tả chi tiết phần nội dung biên bản cần điều chỉnh..."
              placeholderTextColor={colors.input}
              multiline
              numberOfLines={4}
              value={newContent}
              onChangeText={setNewContent}
            />

            <Text style={styles.inputLabel}>Lý do (tùy chọn)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Ví dụ: Bổ sung quyết định của cuộc họp"
              placeholderTextColor={colors.input}
              value={newReason}
              onChangeText={setNewReason}
            />

            <TouchableOpacity
              style={styles.submitBtn}
              onPress={handleCreate}
              disabled={creating}
            >
              {creating ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.submitText}>Gửi yêu cầu</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  pill: {
    paddingHorizontal: 11,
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
    paddingBottom: 32,
    gap: 12,
  },
  card: {
    backgroundColor: colors.popover,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  meetingName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.foreground,
  },
  contentText: {
    fontSize: 14,
    color: colors.foreground,
    lineHeight: 20,
  },
  reasonText: {
    fontSize: 12,
    color: colors.mutedForeground,
    marginTop: 6,
    fontStyle: 'italic',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaText: {
    fontSize: 11,
    color: colors.mutedForeground,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  rejectBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.errorBg,
    alignItems: 'center',
  },
  rejectText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.error,
  },
  approveBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  approveText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryForeground,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.popover,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.foreground,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.foreground,
    marginBottom: 14,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  submitBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  submitText: {
    color: colors.primaryForeground,
    fontSize: 15,
    fontWeight: '600',
  },
});
