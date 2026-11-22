import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { VoiceProfile } from '../types';
import { colors } from '@/shared/theme/colors';
import { formatDate, formatDateTime, formatRelativeTime, formatBytes } from '@/shared/utils/format';

interface VoiceProfileCardProps {
  item: VoiceProfile;
  index: number;
  isPlaying: boolean;
  isActiveTrack: boolean;
  currentTime: number;
  trackDuration: number;
  isBusy: boolean;
  onTogglePlay: (audioUrl: string) => void;
  onSetDefault: (id: string) => void;
  onDelete: (id: string) => void;
  onReRecord?: () => void;
}

export const VoiceProfileCard: React.FC<VoiceProfileCardProps> = ({
  item,
  index,
  isPlaying,
  isActiveTrack,
  trackDuration,
  isBusy,
  onTogglePlay,
  onSetDefault,
  onDelete,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const audioUrl = item.url || item.downloadUrl || item.audioUrl;
  const rawName =
    item.name || item.storageObject?.originalFileName || `Mẫu giọng #${index + 1}`;
  let displayName = rawName;
  try {
    displayName = decodeURIComponent(rawName);
  } catch {
    displayName = rawName;
  }

  const isDefault = Boolean(item.isDefault);
  const dateValue = item.createdAt || item.storageObject?.createdAt;

  const totalSec =
    isActiveTrack && trackDuration > 0
      ? trackDuration
      : item.durationSeconds || 0;

  const fileSize = item.storageObject?.fileSize;

  return (
    <View style={[styles.card, isDefault && styles.cardActive]}>
      {/* Compact Main Row */}
      <TouchableOpacity
        style={styles.compactRow}
        onPress={() => setIsExpanded((prev) => !prev)}
        activeOpacity={0.7}
      >
        {/* Left Icon Badge */}
        <View style={[styles.avatarIcon, isDefault ? styles.avatarDefault : styles.avatarBackup]}>
          <Ionicons
            name={isDefault ? 'person' : 'mic'}
            size={20}
            color={isDefault ? '#2563EB' : '#7C3AED'}
          />
        </View>

        {/* Center Info */}
        <View style={styles.centerInfo}>
          <View style={styles.titleRow}>
            <Text style={styles.titleText} numberOfLines={1}>
              {displayName}
            </Text>
            {isDefault ? (
              <View style={styles.badgeActive}>
                <Text style={styles.badgeActiveText}>Đang kích hoạt</Text>
              </View>
            ) : (
              <View style={styles.badgeBackup}>
                <Text style={styles.badgeBackupText}>Dự phòng</Text>
              </View>
            )}
          </View>

          <Text style={styles.subtitleText} numberOfLines={1}>
            {totalSec > 0 ? `${Math.round(totalSec)}s • ` : ''}
            Cập nhật {formatRelativeTime(dateValue)}
          </Text>
        </View>

        {/* Right Speaker Button */}
        <TouchableOpacity
          style={[
            styles.speakerBtn,
            isActiveTrack && isPlaying && styles.speakerBtnPlaying,
            !audioUrl && styles.speakerBtnDisabled,
          ]}
          disabled={!audioUrl}
          onPress={(e) => {
            e.stopPropagation();
            if (audioUrl) onTogglePlay(audioUrl);
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.75}
        >
          <Ionicons
            name={
              isActiveTrack && isPlaying
                ? 'volume-high'
                : 'volume-medium-outline'
            }
            size={22}
            color={
              isActiveTrack && isPlaying
                ? colors.primary
                : colors.foreground
            }
          />
        </TouchableOpacity>

        {/* Small Chevron indicator */}
        <View style={styles.chevronWrap}>
          <Ionicons
            name={isExpanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={colors.mutedForeground}
          />
        </View>
      </TouchableOpacity>

      {/* Expanded Details Section */}
      {isExpanded && (
        <View style={styles.expandedSection}>
          <View style={styles.divider} />

          {/* Detailed Info Grid */}
          <View style={styles.detailsGrid}>
            {/* <View style={styles.detailItemFull}>
              <Text style={styles.detailLabel}>Tệp lưu trữ</Text>
              <Text style={styles.detailValue} numberOfLines={1}>
                {item.storageObject?.originalFileName || displayName}
              </Text>
            </View> */}

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Thời lượng</Text>
              <Text style={styles.detailValue}>
                {totalSec > 0 ? `${Math.round(totalSec)} giây` : 'Chưa xác định'}
              </Text>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>Dung lượng</Text>
              <Text style={styles.detailValue}>
                {formatBytes(fileSize)}
              </Text>
            </View>

            <View style={styles.detailItemFull}>
              <Text style={styles.detailLabel}>Thời gian tải lên</Text>
              <Text style={styles.detailValue}>
                {formatDateTime(dateValue)} ({formatRelativeTime(dateValue)})
              </Text>
            </View>
          </View>

          {/* Action Buttons Row */}
          <View style={styles.actionsRow}>
            {isDefault ? (
              <View style={styles.defaultActiveBadge}>
                <Ionicons name="checkmark-circle" size={16} color="#059669" />
                <Text style={styles.defaultActiveText}>
                  Đang là giọng mặc định
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.setDefaultBtn}
                onPress={() => onSetDefault(item.id)}
                disabled={isBusy}
                activeOpacity={0.8}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={16}
                      color={colors.primary}
                    />
                    <Text style={styles.setDefaultText}>Đặt làm mặc định</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => onDelete(item.id)}
              disabled={isBusy}
              activeOpacity={0.8}
            >
              {isBusy ? (
                <ActivityIndicator size="small" color={colors.destructive} />
              ) : (
                <>
                  <Ionicons name="trash-outline" size={16} color={colors.destructive} />
                  <Text style={styles.deleteText}>Xóa</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  cardActive: {
    borderColor: '#93C5FD',
    backgroundColor: '#FAFCFF',
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
  },
  avatarIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarDefault: {
    backgroundColor: '#EFF6FF',
  },
  avatarBackup: {
    backgroundColor: '#F5F3FF',
  },
  centerInfo: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.foreground,
    maxWidth: '65%',
  },
  badgeActive: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeActiveText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  badgeBackup: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeBackupText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#4B5563',
  },
  subtitleText: {
    fontSize: 12,
    color: colors.mutedForeground,
  },
  speakerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  speakerBtnPlaying: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  speakerBtnDisabled: {
    opacity: 0.4,
  },
  chevronWrap: {
    marginLeft: 2,
  },
  expandedSection: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  divider: {
    height: 1,
    backgroundColor: '#EDF2F7',
    marginBottom: 12,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  detailItem: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  detailItemFull: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  detailLabel: {
    fontSize: 10,
    color: colors.mutedForeground,
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.foreground,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 4,
  },
  defaultActiveBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  defaultActiveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
  },
  setDefaultBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  setDefaultText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.destructive,
  },
});
