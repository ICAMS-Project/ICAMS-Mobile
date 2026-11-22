import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MeetingRecord } from '../types';
import { formatDate, parseServerDate } from '@/shared/utils/format';

interface MeetingActionSheetModalProps {
  visible: boolean;
  meeting: MeetingRecord | null;
  togglingStatus?: boolean;
  onClose: () => void;
  onAddMember: () => void;
  onEdit: () => void;
  onToggleStatus: () => void;
  onViewDetail: () => void;
}

const formatMeetingTime = (startStr?: string | null): string => {
  if (!startStr) return 'Chưa có lịch';
  const d = parseServerDate(startStr);
  if (!d) return formatDate(startStr);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} • ${dd}/${mo}/${d.getFullYear()}`;
};

export const MeetingActionSheetModal: React.FC<MeetingActionSheetModalProps> = ({
  visible,
  meeting,
  togglingStatus = false,
  onClose,
  onAddMember,
  onEdit,
  onToggleStatus,
  onViewDetail,
}) => {
  const { height } = useWindowDimensions();
  if (!meeting) return null;

  const isInactive = meeting.status === 'inactive';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { maxHeight: Math.round(height * 0.85) }]}>

          {/* Meeting Info Header */}
          <View style={styles.header}>
            <View style={styles.headerInfo}>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusBadge,
                    isInactive ? styles.statusInactive : styles.statusActive,
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: isInactive ? '#94A3B8' : '#10B981' },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      { color: isInactive ? '#64748B' : '#047857' },
                    ]}
                  >
                    {isInactive ? 'Tạm ngưng' : 'Đang hoạt động'}
                  </Text>
                </View>
                <Text style={styles.timeText}>
                  {formatMeetingTime(meeting.scheduledStart)}
                </Text>
              </View>

              <Text style={styles.title} numberOfLines={2}>
                {meeting.title}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              disabled={togglingStatus}
            >
              <Ionicons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Grouped Mana Actions (giống 3 icon: thêm thành viên, chỉnh sửa, tắt/bật hoạt động) */}
          <View style={styles.actionsBox}>
            <TouchableOpacity
              style={styles.actionItem}
              onPress={onAddMember}
              disabled={togglingStatus}
              activeOpacity={0.75}
            >
              <View style={[styles.actionIconCircle, styles.iconBlueBg]}>
                <Ionicons name="person-add-outline" size={20} color="#1D4ED8" />
              </View>
              <Text style={styles.actionLabel}>Thêm thành viên</Text>
            </TouchableOpacity>

            <View style={styles.actionDivider} />

            <TouchableOpacity
              style={styles.actionItem}
              onPress={onEdit}
              disabled={togglingStatus}
              activeOpacity={0.75}
            >
              <View style={[styles.actionIconCircle, styles.iconSlateBg]}>
                <Ionicons name="pencil-outline" size={20} color="#334155" />
              </View>
              <Text style={styles.actionLabel}>Chỉnh sửa</Text>
            </TouchableOpacity>

            <View style={styles.actionDivider} />

            <TouchableOpacity
              style={styles.actionItem}
              onPress={onToggleStatus}
              disabled={togglingStatus}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.actionIconCircle,
                  isInactive ? styles.iconGreenBg : styles.iconRedBg,
                ]}
              >
                {togglingStatus ? (
                  <ActivityIndicator
                    size="small"
                    color={isInactive ? '#059669' : '#DC2626'}
                  />
                ) : (
                  <Ionicons
                    name="power-outline"
                    size={20}
                    color={isInactive ? '#059669' : '#DC2626'}
                  />
                )}
              </View>
              <Text
                style={[
                  styles.actionLabel,
                  { color: isInactive ? '#059669' : '#DC2626' },
                ]}
              >
                {isInactive ? 'Kích hoạt' : 'Tắt hoạt động'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Primary Action: Go to Detail */}
          <TouchableOpacity
            style={styles.detailBtn}
            onPress={onViewDetail}
            disabled={togglingStatus}
            activeOpacity={0.85}
          >
            <Text style={styles.detailBtnText}>Xem chi tiết cuộc họp</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerInfo: {
    flex: 1,
    gap: 6,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  statusActive: {
    backgroundColor: '#ECFDF5',
  },
  statusInactive: {
    backgroundColor: '#F1F5F9',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  timeText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  title: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 22,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  actionItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  actionDivider: {
    width: 1,
    height: 38,
    backgroundColor: '#E2E8F0',
  },
  actionIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBlueBg: {
    backgroundColor: '#EFF6FF',
  },
  iconSlateBg: {
    backgroundColor: '#E2E8F0',
  },
  iconRedBg: {
    backgroundColor: '#FEF2F2',
  },
  iconGreenBg: {
    backgroundColor: '#ECFDF5',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
  },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1D4ED8',
    paddingVertical: 13,
    borderRadius: 12,
  },
  detailBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
