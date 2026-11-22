import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  useFocusEffect,
  useNavigation,
  CompositeNavigationProp,
} from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList, CustomerTabParamList } from '@/app/navigation/types';
import { useAuth } from '@/app/providers/AuthProvider';
import { workspaceService } from '../services/workspaceService';
import { Workspace, WorkspaceUser } from '../types';
import { meetingService } from '@/features/meeting-records/services/meetingService';
import { MeetingRecord } from '@/features/meeting-records/types';
import { colors } from '@/shared/theme/colors';
import { EmptyState } from '@/shared/components';
import { formatDate, parseServerDate } from '@/shared/utils/format';
import { getWorkspaceRoleBadgeLabel, isWorkspaceManager } from '@/shared/utils/role';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'WorkspacesTab'>,
  NativeStackNavigationProp<AppStackParamList>
>;

type FilterTab = 'all' | 'active' | 'inactive';

const AVATAR_COLORS = ['#1D4ED8', '#0D9488', '#4F46E5', '#0284C7', '#7C3AED'];

const WORKSPACE_THEMES = [
  { bg: '#2563EB', icon: 'grid-outline' as const },
  { bg: '#4F46E5', icon: 'layers-outline' as const },
  { bg: '#0D9488', icon: 'briefcase-outline' as const },
  { bg: '#7C3AED', icon: 'planet-outline' as const },
  { bg: '#0284C7', icon: 'business-outline' as const },
  { bg: '#059669', icon: 'cube-outline' as const },
];

const getWorkspaceTheme = (idOrName: string, isActive: boolean) => {
  if (!isActive) {
    return { bg: '#E2E8F0', iconColor: '#94A3B8', icon: 'business-outline' as const };
  }
  let hash = 0;
  for (let i = 0; i < idOrName.length; i++) {
    hash = (hash << 5) - hash + idOrName.charCodeAt(i);
    hash |= 0;
  }
  const theme = WORKSPACE_THEMES[Math.abs(hash) % WORKSPACE_THEMES.length];
  return { bg: theme.bg, iconColor: '#FFFFFF', icon: theme.icon };
};

const getWorkspaceStatus = (ws: Workspace): 'active' | 'inactive' => {
  if (typeof ws.isActive === 'boolean') {
    return ws.isActive ? 'active' : 'inactive';
  }
  const raw = (ws.isActive ?? ws.status ?? 'active').toString().trim().toLowerCase();
  if (
    raw === 'inactive' ||
    raw === 'false' ||
    raw === '0' ||
    raw === 'paused' ||
    raw === 'suspended'
  ) {
    return 'inactive';
  }
  return 'active';
};

const getMemberInitials = (member: WorkspaceUser): string => {
  const name = member.user?.fullName || member.fullName || member.user?.email || member.email || 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const formatMeetingTime = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  const d = parseServerDate(dateStr);
  if (!d) return formatDate(dateStr);

  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  if (isToday) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `Hôm nay ${hh}:${mm}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear();

  if (isYesterday) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `Hôm qua ${hh}:${mm}`;
  }

  const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays >= 2 && diffDays <= 7) {
    return `${diffDays} ngày trước`;
  }

  return formatDate(dateStr);
};

export const WorkspaceListScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { user } = useAuth();

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [meetingStatsMap, setMeetingStatsMap] = useState<
    Record<string, { count: number; latest?: MeetingRecord }>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [sortDesc, setSortDesc] = useState(true);

  const fetchMeetingStatsForWorkspaces = async (wsList: Workspace[]) => {
    if (wsList.length === 0) {
      setMeetingStatsMap({});
      return;
    }
    const results = await Promise.allSettled(
      wsList.map(async (ws) => {
        const meetings = await meetingService.getMeetingsByWorkspace(ws.id);
        const sorted = [...meetings].sort((a, b) => {
          const tA = new Date(a.scheduledStart || a.createdAt || 0).getTime();
          const tB = new Date(b.scheduledStart || b.createdAt || 0).getTime();
          return tB - tA;
        });
        return {
          workspaceId: ws.id,
          count: meetings.length,
          latest: sorted[0],
        };
      })
    );

    const nextMap: Record<string, { count: number; latest?: MeetingRecord }> = {};
    results.forEach((res) => {
      if (res.status === 'fulfilled') {
        nextMap[res.value.workspaceId] = {
          count: res.value.count,
          latest: res.value.latest,
        };
      }
    });
    setMeetingStatsMap(nextMap);
  };

  const fetchWorkspaces = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError('');
    try {
      const data = await workspaceService.getMyWorkspaces();
      setWorkspaces(data);
      fetchMeetingStatsForWorkspaces(data);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
        err?.message ||
        'Không thể tải danh sách không gian làm việc.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchWorkspaces();
    }, [])
  );

  const resolveMyRole = useCallback(
    (ws: Workspace): string | undefined => {
      const members = ws.workspaceUsers || ws.users || ws.members || [];
      const matchedMember = members.find(
        (wu) =>
          (user?.id && (wu.userId === user.id || wu.user?.id === user.id)) ||
          (user?.email && (wu.user?.email === user.email || wu.email === user.email))
      );
      return ws.workspaceRole || ws.myRole || matchedMember?.workspaceRole;
    },
    [user?.id, user?.email]
  );

  const stats = useMemo(() => {
    let active = 0;
    let inactive = 0;

    workspaces.forEach((ws) => {
      if (getWorkspaceStatus(ws) === 'active') active += 1;
      else inactive += 1;
    });

    return { total: workspaces.length, active, inactive };
  }, [workspaces]);

  const filteredWorkspaces = useMemo(() => {
    return workspaces
      .filter((ws) => {
        const keyword = search.trim().toLowerCase();
        const matchesSearch =
          !keyword ||
          ws.name?.toLowerCase().includes(keyword) ||
          ws.description?.toLowerCase().includes(keyword);

        const wsStatus = getWorkspaceStatus(ws);

        let matchesTab = true;
        if (filterTab === 'active') matchesTab = wsStatus === 'active';
        else if (filterTab === 'inactive') matchesTab = wsStatus === 'inactive';

        return matchesSearch && matchesTab;
      })
      .sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return sortDesc ? timeB - timeA : timeA - timeB;
      });
  }, [workspaces, search, filterTab, sortDesc]);

  const filterTabsConfig = useMemo(
    () => [
      { key: 'all' as FilterTab, label: `Tất cả (${stats.total})` },
      {
        key: 'active' as FilterTab,
        label: `Đang hoạt động (${stats.active})`,
        dotColor: '#10B981',
      },
      {
        key: 'inactive' as FilterTab,
        label: `Tạm ngưng (${stats.inactive})`,
        dotColor: '#94A3B8',
      },
    ],
    [stats]
  );

  const renderHeader = () => (
    <View style={styles.listHeaderWrap}>
      {/* Search + Filter Action Row */}
      <View style={styles.searchRow}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={17} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm workspace hoặc cuộc họp..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={17} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.sortIconBtn}
          onPress={() => setSortDesc((prev) => !prev)}
          activeOpacity={0.75}
        >
          <Ionicons name="options-outline" size={18} color="#475569" />
        </TouchableOpacity>
      </View>

      {/* Filter Tabs / Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillsScroll}
      >
        {filterTabsConfig.map((tab) => {
          const active = filterTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => setFilterTab(tab.key)}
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

      {/* Subheader Title & Sort Order */}
      <View style={styles.subHeaderRow}>
        <Text style={styles.subHeaderTitle}>Danh sách không gian</Text>
        <TouchableOpacity
          style={styles.sortInlineBtn}
          onPress={() => setSortDesc((prev) => !prev)}
          activeOpacity={0.7}
        >
          <Ionicons
            name={sortDesc ? 'arrow-down-outline' : 'arrow-up-outline'}
            size={13}
            color="#64748B"
            style={{ marginRight: 3 }}
          />
          <Text style={styles.sortInlineText}>
            {sortDesc ? 'Mới nhất' : 'Cũ nhất'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderWorkspaceItem = ({ item }: { item: Workspace }) => {
    const role = resolveMyRole(item);
    const isManager = Boolean(role && isWorkspaceManager(role));
    const isActive = getWorkspaceStatus(item) === 'active';
    const membersList = item.workspaceUsers || item.users || item.members || [];
    const memberCount =
      membersList.length > 0 ? membersList.length : item.memberCount || 0;

    const visibleMembers = membersList.slice(0, 3);
    const extraCount = membersList.length > 3 ? membersList.length - 3 : 0;
    const meetingStats = meetingStatsMap[item.id];
    const latestMeeting = meetingStats?.latest;

    const theme = getWorkspaceTheme(item.name || item.id, isActive);
    const roleBadgeLabel = getWorkspaceRoleBadgeLabel(role);

    return (
      <TouchableOpacity
        style={[styles.card, !isActive && styles.cardInactive]}
        activeOpacity={0.78}
        onPress={() =>
          navigation.navigate('MeetingList', {
            workspaceId: item.id,
            workspaceName: item.name,
          })
        }
      >
        {/* Top Row: Icon + Badges + Title + More Button */}
        <View style={styles.cardTop}>
          <View style={[styles.wsIconBox, { backgroundColor: theme.bg }]}>
            <Ionicons name={theme.icon} size={20} color={theme.iconColor} />
          </View>

          <View style={styles.cardTitleWrap}>
            <View style={styles.badgeRow}>
              {/* Cấp workspace chỉ có Manager và Member */}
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
                  {roleBadgeLabel}
                </Text>
              </View>

              {/* Status Badge */}
              <View
                style={[
                  styles.statusBadge,
                  isActive ? styles.statusBadgeActive : styles.statusBadgeInactive,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    isActive ? styles.statusDotActive : styles.statusDotInactive,
                  ]}
                />
                <Text
                  style={[
                    styles.statusBadgeText,
                    isActive ? styles.statusBadgeTextActive : styles.statusBadgeTextInactive,
                  ]}
                >
                  {isActive ? 'Đang hoạt động' : 'Tạm ngưng'}
                </Text>
              </View>
            </View>

            {/* Workspace Title */}
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.name}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.moreBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() =>
              navigation.navigate('WorkspaceDetail', {
                workspaceId: item.id,
                workspaceName: item.name,
              })
            }
          >
            <Ionicons name="ellipsis-vertical" size={17} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        {/* Optional Description (Compact, max 1 line) */}
        {item.description ? (
          <Text style={styles.cardDesc} numberOfLines={1}>
            {item.description}
          </Text>
        ) : null}

        {/* Members Count + Meeting Count + Avatar Stack */}
        <View style={styles.membersRow}>
          <View style={styles.metaGroup}>
            <View style={styles.metaItem}>
              <Ionicons name="people-outline" size={14} color="#64748B" />
              <Text style={styles.metaBoldText}>{memberCount} thành viên</Text>
            </View>

            {meetingStats !== undefined ? (
              <>
                <Text style={styles.metaDot}>•</Text>
                <View style={styles.metaItem}>
                  <Ionicons name="chatbubbles-outline" size={14} color="#64748B" />
                  <Text style={styles.metaBoldText}>{meetingStats.count} cuộc họp</Text>
                </View>
              </>
            ) : null}
          </View>

          {visibleMembers.length > 0 ? (
            <View style={styles.avatarStack}>
              {visibleMembers.map((m, idx) => (
                <View
                  key={m.userId || m.id || idx}
                  style={[
                    styles.miniAvatar,
                    {
                      backgroundColor: AVATAR_COLORS[idx % AVATAR_COLORS.length],
                      marginLeft: idx === 0 ? 0 : -8,
                      zIndex: 10 - idx,
                    },
                  ]}
                >
                  <Text style={styles.miniAvatarText}>{getMemberInitials(m)}</Text>
                </View>
              ))}
              {extraCount > 0 ? (
                <View style={[styles.miniAvatar, styles.extraAvatar, { marginLeft: -8 }]}>
                  <Text style={styles.extraAvatarText}>+{extraCount}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Bottom Info Strip: Cuộc họp gần nhất */}
        <View style={styles.footerStrip}>
          {latestMeeting ? (
            <>
              <View style={styles.footerStripLeft}>
                <Ionicons name="time-outline" size={13.5} color="#64748B" />
                <Text style={styles.footerStripText} numberOfLines={1}>
                  Họp gần nhất:{' '}
                  <Text style={styles.footerMeetingTitle}>{latestMeeting.title}</Text>
                </Text>
              </View>
              <Text style={styles.footerDateText}>
                {formatMeetingTime(latestMeeting.scheduledStart || latestMeeting.createdAt)}
              </Text>
            </>
          ) : (
            <>
              <View style={styles.footerStripLeft}>
                <Ionicons name="time-outline" size={13.5} color="#94A3B8" />
                <Text style={styles.footerStripTextMuted}>
                  {meetingStats !== undefined ? 'Chưa có cuộc họp nào' : 'Đang tải...'}
                </Text>
              </View>
              <Text style={styles.footerLinkText}>Chi tiết →</Text>
            </>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTag}>ICAMS WORKSPACE</Text>
            <View style={styles.brandDot} />
          </View>
          <Text style={styles.headerTitle}>Không gian làm việc</Text>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.bellBtn}
            onPress={() => navigation.navigate('NotificationsTab')}
            activeOpacity={0.8}
          >
            <Ionicons name="notifications-outline" size={19} color="#1E293B" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.avatarChip}
            onPress={() => navigation.navigate('ProfileTab')}
            activeOpacity={0.8}
          >
            <Text style={styles.avatarText}>
              {(user?.fullName || user?.email || 'U').charAt(0).toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Error Banner */}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
        </View>
      ) : null}

      {/* Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#1D4ED8" />
          <Text style={styles.loadingText}>Đang tải không gian làm việc...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredWorkspaces}
          keyExtractor={(item) => item.id}
          renderItem={renderWorkspaceItem}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchWorkspaces(true);
              }}
              colors={['#1D4ED8']}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="briefcase-outline"
              title="Chưa có không gian làm việc"
              description={
                search || filterTab !== 'all'
                  ? 'Không tìm thấy workspace phù hợp với bộ lọc hiện tại.'
                  : 'Bạn chưa tham gia không gian làm việc nào.'
              }
              actionLabel="Tải lại"
              onAction={() => fetchWorkspaces()}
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
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerLeft: {
    flex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  brandTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
    letterSpacing: 1.1,
  },
  brandDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarChip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  listContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 10,
  },
  listHeaderWrap: {
    gap: 10,
    marginBottom: 2,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 11,
    height: 42,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  sortIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillsScroll: {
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
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    paddingHorizontal: 2,
  },
  subHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  sortInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
  },
  sortInlineText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  errorBox: {
    marginHorizontal: 16,
    marginTop: 8,
    padding: 10,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },

  /* Flat Card Styling - Không đổ bóng, gọn gàng, hiện đại */
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.88,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  wsIconBox: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  cardTitleWrap: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  roleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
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
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusBadgeInactive: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusDotActive: {
    backgroundColor: '#10B981',
  },
  statusDotInactive: {
    backgroundColor: '#94A3B8',
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  statusBadgeTextActive: {
    color: '#047857',
  },
  statusBadgeTextInactive: {
    color: '#64748B',
  },
  moreBtn: {
    padding: 3,
    marginTop: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 20,
  },
  cardDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 5,
    lineHeight: 16,
  },
  membersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  metaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  metaDot: {
    fontSize: 11,
    color: '#94A3B8',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaBoldText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  miniAvatarText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  extraAvatar: {
    backgroundColor: '#E2E8F0',
  },
  extraAvatarText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
  },
  footerStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginTop: 9,
  },
  footerStripLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginRight: 6,
  },
  footerStripText: {
    flex: 1,
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '500',
  },
  footerStripTextMuted: {
    flex: 1,
    fontSize: 11.5,
    color: '#94A3B8',
    fontWeight: '500',
  },
  footerMeetingTitle: {
    color: '#0F172A',
    fontWeight: '600',
  },
  footerDateText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  footerLinkText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1D4ED8',
  },
});
