import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList } from '@/app/navigation/types';
import { useAuth } from '@/app/providers/AuthProvider';
import { meetingService } from '../services/meetingService';
import { workspaceService } from '@/features/workspaces/services/workspaceService';
import { Workspace, WorkspaceUser } from '@/features/workspaces/types';
import { MeetingRecord, MeetingRecordUser } from '../types';
import {
  MeetingCard,
  MeetingFilterTabs,
  MeetingFilterTab,
  CreateMeetingModal,
  WorkspaceSummaryHero,
} from '../components';
import { EmptyState } from '@/shared/components';
import { isMeetingManager, isWorkspaceManager } from '@/shared/utils/role';

type RouteProps = RouteProp<AppStackParamList, 'MeetingList'>;
type NavProp = NativeStackNavigationProp<AppStackParamList>;

export const MeetingListScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavProp>();
  const { user } = useAuth();
  const { workspaceId, workspaceName } = route.params;

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [meetingUsersMap, setMeetingUsersMap] = useState<
    Record<string, MeetingRecordUser[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<MeetingFilterTab>('all');
  const [createModalVisible, setCreateModalVisible] = useState(false);

  const fetchMeetingUsersBatch = async (mList: MeetingRecord[]) => {
    const needed = mList.filter((m) => !m.meetingUsers || m.meetingUsers.length === 0);
    if (needed.length === 0) return;

    const results = await Promise.allSettled(
      needed.map(async (m) => {
        const users = await meetingService.getMeetingUsers(m.id);
        return { meetingId: m.id, users };
      })
    );

    const nextMap: Record<string, MeetingRecordUser[]> = {};
    results.forEach((res) => {
      if (res.status === 'fulfilled') {
        nextMap[res.value.meetingId] = res.value.users;
      }
    });
    setMeetingUsersMap((prev) => ({ ...prev, ...nextMap }));
  };

  const fetchData = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const [wsData, meetingData] = await Promise.all([
        workspaceService.getWorkspaceById(workspaceId),
        meetingService.getMeetingsByWorkspace(workspaceId),
      ]);
      setWorkspace(wsData);
      setMeetings(meetingData);
      fetchMeetingUsersBatch(meetingData);
    } catch (err: any) {
      Alert.alert(
        'Lỗi tải dữ liệu',
        err?.response?.data?.message || err?.message || 'Không thể tải danh sách cuộc họp.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [workspaceId])
  );

  const members: WorkspaceUser[] = useMemo(() => {
    if (!workspace) return [];
    return workspace.users || workspace.members || workspace.workspaceUsers || [];
  }, [workspace]);

  const currentUserRole = useMemo(() => {
    const directRole = workspace?.workspaceRole || workspace?.myRole;
    if (directRole) return directRole;
    const found = members.find(
      (m) => m.userId === user?.id || m.user?.id === user?.id || m.email === user?.email
    );
    return found?.workspaceRole;
  }, [workspace, members, user]);

  const isWsManager = isWorkspaceManager(currentUserRole);

  const totalDurationText = useMemo(() => {
    let totalSec = 0;
    meetings.forEach((m) => {
      if (m.audioUpload?.durationSeconds) {
        totalSec += m.audioUpload.durationSeconds;
      } else if (m.durationMinutes) {
        totalSec += m.durationMinutes * 60;
      }
    });
    if (totalSec === 0) return '0 giờ';
    const hours = (totalSec / 3600).toFixed(1);
    return `${hours} giờ`;
  }, [meetings]);

  const resolveMyMeetingRole = useCallback(
    (m: MeetingRecord): 'Manager' | 'Secretary' | 'Participant' => {
      const users = m.meetingUsers || meetingUsersMap[m.id] || [];
      if (users.length > 0) {
        const found = users.find(
          (u) =>
            (user?.id && (u.userId === user.id || u.user?.id === user.id)) ||
            (user?.email && (u.email === user.email || u.user?.email === user.email))
        );
        if (found?.meetingRole) {
          const r = found.meetingRole.toLowerCase();
          if (r === 'manager') return 'Manager';
          if (r === 'secretary') return 'Secretary';
          return 'Participant';
        }
      }
      if (m.creatorId && user?.id && m.creatorId === user.id) return 'Manager';
      if (m.myRole) {
        const r = m.myRole.toLowerCase();
        if (r === 'manager') return 'Manager';
        if (r === 'secretary') return 'Secretary';
      }
      return 'Participant';
    },
    [user?.id, user?.email, meetingUsersMap]
  );

  const getMeetingStatusKey = useCallback(
    (m: MeetingRecord): 'upcoming' | 'finalized' | 'pending' | 'archived' => {
      if (m.status === 'inactive') return 'archived';
      if (
        m.audioUpload?.processingStatus === 'completed' ||
        m.status === 'completed'
      ) {
        return 'finalized';
      }
      if (m.audioUploadId || m.audioUpload) return 'pending';
      return 'upcoming';
    },
    []
  );

  const filterStats = useMemo(() => {
    let host = 0;
    let secretary = 0;
    let upcoming = 0;
    let finalized = 0;
    let pending = 0;

    meetings.forEach((m) => {
      const role = resolveMyMeetingRole(m);
      if (role === 'Manager') host += 1;
      if (role === 'Secretary') secretary += 1;

      const st = getMeetingStatusKey(m);
      if (st === 'upcoming') upcoming += 1;
      else if (st === 'finalized') finalized += 1;
      else if (st === 'pending') pending += 1;
    });

    return {
      total: meetings.length,
      host,
      secretary,
      upcoming,
      finalized,
      pending,
    };
  }, [meetings, resolveMyMeetingRole, getMeetingStatusKey]);

  const filteredMeetings = useMemo(() => {
    return meetings.filter((m) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        m.title?.toLowerCase().includes(q) ||
        m.description?.toLowerCase().includes(q) ||
        m.location?.toLowerCase().includes(q);

      const role = resolveMyMeetingRole(m);
      const st = getMeetingStatusKey(m);

      let matchesTab = true;
      if (filterTab === 'host') matchesTab = role === 'Manager';
      else if (filterTab === 'secretary') matchesTab = role === 'Secretary';
      else if (filterTab === 'upcoming') matchesTab = st === 'upcoming';
      else if (filterTab === 'finalized') matchesTab = st === 'finalized';
      else if (filterTab === 'pending') matchesTab = st === 'pending';

      return matchesSearch && matchesTab;
    });
  }, [meetings, search, filterTab, resolveMyMeetingRole, getMeetingStatusKey]);

  const handleJoinMeeting = (m: MeetingRecord) => {
    if (m.meetingLink) {
      Linking.openURL(m.meetingLink).catch(() => {
        navigation.navigate('MeetingDetail', {
          meetingId: m.id,
          workspaceId,
          meetingTitle: m.title,
        });
      });
    } else {
      navigation.navigate('MeetingDetail', {
        meetingId: m.id,
        workspaceId,
        meetingTitle: m.title,
      });
    }
  };

  const renderHeader = () => (
    <View style={styles.headerSectionWrap}>
      {/* Workspace Summary Hero Card */}
      <WorkspaceSummaryHero
        workspaceName={workspace?.name || workspaceName || 'Workspace'}
        description={workspace?.description}
        isManager={isWsManager}
        memberCount={members.length}
        meetingCount={meetings.length}
        totalDurationText={totalDurationText}
        onCreateMeeting={() => setCreateModalVisible(true)}
        onPressMembers={() =>
          navigation.navigate('WorkspaceDetail', {
            workspaceId,
            workspaceName: workspace?.name || workspaceName,
          })
        }
        onPressInfo={() =>
          navigation.navigate('WorkspaceDetail', {
            workspaceId,
            workspaceName: workspace?.name || workspaceName,
          })
        }
      />

      {/* Filter Tabs */}
      <MeetingFilterTabs
        activeTab={filterTab}
        onSelectTab={setFilterTab}
        stats={filterStats}
      />

      {/* Search Input Bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={17} color="#94A3B8" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm kiếm cuộc họp hoặc địa điểm..."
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
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Brand Header */}
      <View style={styles.brandHeader}>
        <View style={styles.brandHeaderLeft}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>
          <Text style={styles.brandTitle}>ICAMS AI</Text>
          <View style={styles.brandDot} />
          <Text style={styles.brandSub}>Workspaces</Text>
        </View>

        <View style={styles.brandHeaderRight}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() =>
              navigation.navigate('MainTabs', { screen: 'NotificationsTab' })
            }
            activeOpacity={0.8}
          >
            <Ionicons name="notifications-outline" size={19} color="#1E293B" />
            <View style={styles.bellRedDot} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerAvatarBtn}
            onPress={() =>
              navigation.navigate('MainTabs', { screen: 'ProfileTab' })
            }
            activeOpacity={0.8}
          >
            <Text style={styles.headerAvatarText}>
              {(user?.fullName || user?.email || 'U').charAt(0).toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Meeting List Content */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#1D4ED8" />
          <Text style={styles.loadingText}>Đang tải cuộc họp...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredMeetings}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <MeetingCard
              item={item}
              myRole={resolveMyMeetingRole(item)}
              users={meetingUsersMap[item.id]}
              onPress={() =>
                navigation.navigate('MeetingDetail', {
                  meetingId: item.id,
                  workspaceId,
                  meetingTitle: item.title,
                })
              }
            />
          )}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchData(true);
              }}
              colors={['#1D4ED8']}
            />
          }
          ListFooterComponent={
            isWsManager ? (
              <View style={styles.adminBannerWrap}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={16}
                  color="#2563EB"
                />
                <Text style={styles.adminBannerText}>
                  Quyền quản trị viên Manager áp dụng toàn workspace
                </Text>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <EmptyState
              icon="calendar-outline"
              title="Chưa có cuộc họp nào"
              description={
                search || filterTab !== 'all'
                  ? 'Không tìm thấy cuộc họp phù hợp với bộ lọc hiện tại.'
                  : isWsManager
                    ? 'Nhấn nút "+ Tạo mới" để bắt đầu cuộc họp đầu tiên trong workspace.'
                    : 'Hiện tại chưa có cuộc họp nào trong không gian này.'
              }
              actionLabel={isWsManager ? 'Tạo cuộc họp mới' : 'Tải lại'}
              onAction={
                isWsManager ? () => setCreateModalVisible(true) : () => fetchData()
              }
            />
          }
        />
      )}

      {/* Modal Tạo cuộc họp mới */}
      <CreateMeetingModal
        visible={createModalVisible}
        onClose={() => setCreateModalVisible(false)}
        workspaceId={workspaceId}
        onSuccess={() => fetchData(true)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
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
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  brandHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.5,
  },
  brandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  brandSub: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  brandHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellRedDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
  },
  headerAvatarBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  backBtn: {
    padding: 4,
    marginRight: 4,
  },
  listContent: {
    padding: 14,
    paddingBottom: 32,
    gap: 12,
  },
  headerSectionWrap: {
    gap: 12,
    marginBottom: 4,
  },
  searchBar: {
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
  adminBannerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    marginTop: 8,
  },
  adminBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1D4ED8',
  },
});
