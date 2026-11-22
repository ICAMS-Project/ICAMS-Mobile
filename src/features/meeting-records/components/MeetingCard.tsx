import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MeetingRecord, MeetingRecordUser } from '../types';
import { meetingService } from '../services/meetingService';
import { AudioPlayerBar } from '@/shared/components';
import { formatDate, parseServerDate } from '@/shared/utils/format';
import { isMeetingManager } from '@/shared/utils/role';

const AVATAR_COLORS = ['#1D4ED8', '#0D9488', '#4F46E5', '#0284C7', '#7C3AED'];

const formatMeetingTime = (startStr?: string | null, endStr?: string | null): string => {
  if (!startStr) return 'Chưa có lịch';
  const dStart = parseServerDate(startStr);
  if (!dStart) return formatDate(startStr);

  const hh = String(dStart.getHours()).padStart(2, '0');
  const mm = String(dStart.getMinutes()).padStart(2, '0');
  let timeStr = `${hh}:${mm}`;

  if (endStr) {
    const dEnd = parseServerDate(endStr);
    if (dEnd) {
      timeStr += ` - ${String(dEnd.getHours()).padStart(2, '0')}:${String(
        dEnd.getMinutes()
      ).padStart(2, '0')}`;
    }
  }

  const day = String(dStart.getDate()).padStart(2, '0');
  const month = String(dStart.getMonth() + 1).padStart(2, '0');
  return `${timeStr} • ${day}/${month}/${dStart.getFullYear()}`;
};

const getMeetingStatusBadge = (item: MeetingRecord) => {
  if (item.status === 'inactive') {
    return { label: 'Tạm ngưng', bg: '#F1F5F9', text: '#64748B', dot: '#94A3B8' };
  }
  return { label: 'Đang hoạt động', bg: '#ECFDF5', text: '#047857', dot: '#10B981' };
};

const getMyRoleBadge = (myRole: 'Manager' | 'Secretary' | 'Participant') => {
  if (myRole === 'Manager') {
    return {
      label: 'Chủ trì',
      icon: 'star-outline' as const,
      bg: '#EFF6FF',
      border: '#BFDBFE',
      color: '#1D4ED8',
    };
  }
  if (myRole === 'Secretary') {
    return {
      label: 'Thư ký',
      icon: 'document-text-outline' as const,
      bg: '#FAF5FF',
      border: '#E9D5FF',
      color: '#7E22CE',
    };
  }
  return {
    label: 'Thành viên',
    icon: 'person-outline' as const,
    bg: '#F8FAFC',
    border: '#E2E8F0',
    color: '#475569',
  };
};

interface MeetingCardProps {
  item: MeetingRecord;
  myRole: 'Manager' | 'Secretary' | 'Participant';
  users?: MeetingRecordUser[];
  isManager?: boolean;
  onPress: () => void;
  onPressMore?: () => void;
}

export const MeetingCard: React.FC<MeetingCardProps> = ({
  item,
  myRole,
  users = [],
  isManager = false,
  onPress,
  onPressMore,
}) => {
  const primaryAudio = item.audioUpload || item.audioUploads?.[0];
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [resolvedAudioUrl, setResolvedAudioUrl] = useState<string | null>(
    primaryAudio?.storageObject?.url ||
      primaryAudio?.downloadUrl ||
      primaryAudio?.url ||
      primaryAudio?.fileUrl ||
      item.downloadUrl ||
      item.url ||
      item.fileUrl ||
      null
  );

  const participantList = users.length > 0 ? users : item.meetingUsers || [];
  const hostUser = participantList.find((u) => isMeetingManager(u.meetingRole));
  const hostName =
    hostUser?.user?.fullName ||
    hostUser?.fullName ||
    hostUser?.user?.email ||
    hostUser?.email ||
    item.creator?.fullName ||
    item.creator?.email ||
    'Chưa chỉ định';

  const hasAudioRecord = Boolean(
    resolvedAudioUrl || item.audioUploadId || primaryAudio?.id
  );
  const isInactive = item.status === 'inactive';
  const statusInfo = getMeetingStatusBadge(item);
  const roleInfo = getMyRoleBadge(myRole);

  const handleToggleAudio = async () => {
    if (playerExpanded) {
      setPlayerExpanded(false);
      return;
    }

    if (resolvedAudioUrl) {
      setPlayerExpanded(true);
      return;
    }

    const uploadId = item.audioUploadId || primaryAudio?.id;
    if (!uploadId) return;

    setLoadingAudio(true);
    try {
      const upload = await meetingService.getAudioUpload(uploadId);
      const url =
        upload?.storageObject?.url ||
        upload?.downloadUrl ||
        upload?.url ||
        upload?.fileUrl ||
        null;
      setResolvedAudioUrl(url);
    } catch {
      setResolvedAudioUrl(null);
    } finally {
      setLoadingAudio(false);
      setPlayerExpanded(true);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.card, isInactive && styles.cardInactive]}
      activeOpacity={0.85}
      onPress={onPress}
    >
      {/* Top Row: Title + Status Badge */}
      <View style={styles.topRow}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={styles.topRightRow}>
          <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
            <View style={[styles.statusDot, { backgroundColor: statusInfo.dot }]} />
            <Text style={[styles.statusText, { color: statusInfo.text }]}>
              {statusInfo.label}
            </Text>
          </View>
          {isManager ? (
            <TouchableOpacity
              onPress={onPressMore || onPress}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.moreBtn}
              activeOpacity={0.6}
            >
              <Ionicons name="ellipsis-vertical" size={16} color="#64748B" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Role đang làm & Host là ai */}
      <View style={styles.roleHostRow}>
        <View
          style={[
            styles.myRoleBadge,
            { backgroundColor: roleInfo.bg, borderColor: roleInfo.border },
          ]}
        >
          <Ionicons name={roleInfo.icon} size={12} color={roleInfo.color} />
          <Text style={[styles.myRoleText, { color: roleInfo.color }]}>
            {roleInfo.label}
          </Text>
        </View>

        <View style={styles.hostWrap}>
          <Ionicons name="person-circle-outline" size={14} color="#64748B" />
          <Text style={styles.hostText} numberOfLines={1}>
            Host: <Text style={styles.hostName}>{hostName}</Text>
          </Text>
        </View>
      </View>

      {/* Time & Location */}
      <View style={styles.metaRow}>
        <Ionicons name="time-outline" size={14} color="#64748B" />
        <Text style={styles.metaText} numberOfLines={1}>
          {formatMeetingTime(item.scheduledStart, item.scheduledEnd)}
        </Text>
      </View>

      {item.location ? (
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={14} color="#64748B" />
          <Text style={styles.metaText} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
      ) : null}

      {/* Footer: Avatars + Nghe ghi âm */}
      <View style={styles.footerRow}>
        <View style={styles.membersWrap}>
          {participantList.length > 0 ? (
            <>
              <View style={styles.avatarStack}>
                {participantList.slice(0, 4).map((m, idx) => {
                  const name = m.user?.fullName || m.fullName || m.email || 'U';
                  return (
                    <View
                      key={m.id || m.userId || idx}
                      style={[
                        styles.avatarCircle,
                        {
                          backgroundColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
                          marginLeft: idx === 0 ? 0 : -8,
                        },
                      ]}
                    >
                      <Text style={styles.avatarText}>
                        {name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <Text style={styles.memberCountText}>
                {participantList.length} tham gia
              </Text>
            </>
          ) : (
            <Text style={styles.memberEmptyText}>Chưa có thành viên</Text>
          )}
        </View>

        {hasAudioRecord && (
          <TouchableOpacity
            style={[styles.audioBtn, playerExpanded && styles.audioBtnActive]}
            onPress={handleToggleAudio}
            disabled={loadingAudio}
          >
            {loadingAudio ? (
              <ActivityIndicator size="small" color="#1D4ED8" />
            ) : (
              <>
                <Ionicons
                  name={playerExpanded ? 'chevron-up' : 'volume-high-outline'}
                  size={15}
                  color={playerExpanded ? '#FFFFFF' : '#1D4ED8'}
                />
                <Text
                  style={[
                    styles.audioBtnText,
                    playerExpanded && styles.audioBtnTextActive,
                  ]}
                >
                  {playerExpanded ? 'Ẩn trình phát' : 'Nghe ghi âm'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {playerExpanded && (
        <View style={styles.playerWrap}>
          <AudioPlayerBar
            audioUrl={resolvedAudioUrl}
            title={item.audioUpload?.originalName || item.title}
            hideSkip
          />
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  cardInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.82,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  moreBtn: {
    padding: 2,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 21,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  roleHostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  myRoleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  myRoleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  hostWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hostText: {
    fontSize: 12,
    color: '#64748B',
    flexShrink: 1,
  },
  hostName: {
    fontWeight: '600',
    color: '#334155',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 2,
  },
  membersWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  memberCountText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  memberEmptyText: {
    fontSize: 11.5,
    color: '#94A3B8',
  },
  audioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  audioBtnActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  audioBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  audioBtnTextActive: {
    color: '#FFFFFF',
  },
  playerWrap: {
    marginTop: 4,
  },
});
