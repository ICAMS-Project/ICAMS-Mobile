import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface WorkspaceSummaryHeroProps {
  workspaceName: string;
  description?: string;
  isManager: boolean;
  memberCount: number;
  meetingCount: number;
  totalDurationText: string;
  onCreateMeeting?: () => void;
  onPressMembers?: () => void;
  onPressInfo?: () => void;
}

export const WorkspaceSummaryHero: React.FC<WorkspaceSummaryHeroProps> = ({
  workspaceName,
  description,
  isManager,
  memberCount,
  meetingCount,
  totalDurationText,
  onCreateMeeting,
  onPressMembers,
  onPressInfo,
}) => {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.iconBox}>
          <Ionicons name="business-outline" size={22} color="#1D4ED8" />
        </View>

        <View style={styles.infoWrap}>
          <View style={styles.titleRow}>
            <Text style={styles.nameText} numberOfLines={1}>
              {workspaceName}
            </Text>
            <View
              style={[
                styles.roleBadge,
                isManager ? styles.roleBadgeManager : styles.roleBadgeMember,
              ]}
            >
              <Text
                style={[
                  styles.roleBadgeText,
                  isManager ? styles.roleBadgeTextManager : styles.roleBadgeTextMember,
                ]}
              >
                {isManager ? 'Mana' : 'Member'}
              </Text>
            </View>
          </View>

          <Text style={styles.taglineText} numberOfLines={1}>
            {description || 'Không gian làm việc & cuộc họp AI'}
          </Text>
        </View>

        <View style={styles.rightActions}>
          {isManager && onCreateMeeting ? (
            <TouchableOpacity
              style={styles.createBtn}
              onPress={onCreateMeeting}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={styles.createBtnText}>Tạo mới</Text>
            </TouchableOpacity>
          ) : null}

          {onPressInfo ? (
            <TouchableOpacity
              style={styles.infoBtn}
              onPress={onPressInfo}
              activeOpacity={0.7}
            >
              <Ionicons name="information-circle-outline" size={20} color="#475569" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  infoWrap: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nameText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  roleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  roleBadgeManager: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  roleBadgeMember: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  roleBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  roleBadgeTextManager: {
    color: '#1D4ED8',
  },
  roleBadgeTextMember: {
    color: '#475569',
  },
  taglineText: {
    fontSize: 12.5,
    color: '#64748B',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  createBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  infoBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statLabelText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  statValueText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: '#E2E8F0',
  },
});
