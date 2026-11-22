import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';

export type MeetingFilterTab =
  | 'all'
  | 'host'
  | 'secretary'
  | 'upcoming'
  | 'finalized'
  | 'pending';

export interface MeetingFilterStats {
  total: number;
  host: number;
  secretary: number;
  upcoming: number;
  finalized: number;
  pending: number;
}

interface MeetingFilterTabsProps {
  activeTab: MeetingFilterTab;
  onSelectTab: (tab: MeetingFilterTab) => void;
  stats: MeetingFilterStats;
}

export const MeetingFilterTabs: React.FC<MeetingFilterTabsProps> = ({
  activeTab,
  onSelectTab,
  stats,
}) => {
  const tabs: { key: MeetingFilterTab; label: string; dotColor?: string }[] = [
    { key: 'all', label: `Tất cả (${stats.total})` },
    // { key: 'host', label: `Host (${stats.host})` },
    // { key: 'secretary', label: `Thư ký (${stats.secretary})` },
    { key: 'upcoming', label: `Sắp diễn ra (${stats.upcoming})`, dotColor: '#2563EB' },
    { key: 'finalized', label: `Đã chốt biên bản (${stats.finalized})`, dotColor: '#10B981' },
    { key: 'pending', label: `Chờ duyệt (${stats.pending})`, dotColor: '#F59E0B' },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.pill, active && styles.pillActive]}
            onPress={() => onSelectTab(tab.key)}
            activeOpacity={0.8}
          >
            {tab.dotColor ? (
              <View
                style={[
                  styles.pillDot,
                  { backgroundColor: active ? '#FFFFFF' : tab.dotColor },
                ]}
              />
            ) : null}
            <Text style={[styles.pillText, active && styles.pillTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    gap: 6,
    paddingVertical: 2,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pillActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  pillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
