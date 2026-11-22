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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useFocusEffect, useRoute } from '@react-navigation/native';
import { AppStackParamList } from '@/app/navigation/types';
import { useAuth } from '@/app/providers/AuthProvider';
import { workspaceService } from '../services/workspaceService';
import { meetingService } from '@/features/meeting-records/services/meetingService';
import { Workspace, WorkspaceUser } from '../types';
import { AddMemberModal, EditWorkspaceModal } from '../components';
import { ScreenHeader, EmptyState } from '@/shared/components';
import { formatDate } from '@/shared/utils/format';
import { getWorkspaceRoleBadgeLabel, isWorkspaceManager } from '@/shared/utils/role';

type RouteProps = RouteProp<AppStackParamList, 'WorkspaceDetail'>;

export const WorkspaceDetailScreen: React.FC = () => {
  const route = useRoute<RouteProps>();
  const { user } = useAuth();
  const { workspaceId, workspaceName } = route.params;

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [meetingCount, setMeetingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  // Modals (chỉ dành cho role Mana)
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [addMemberModalVisible, setAddMemberModalVisible] = useState(false);
  const [removingUserId, setRemovingUserId] = useState<string | null>(null);

  const fetchData = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const [wsData, meetingData] = await Promise.all([
        workspaceService.getWorkspaceById(workspaceId),
        meetingService.getMeetingsByWorkspace(workspaceId),
      ]);
      setWorkspace(wsData);
      setMeetingCount(meetingData.length);
    } catch (err: any) {
      Alert.alert(
        'Lỗi tải dữ liệu',
        err?.response?.data?.message || err?.message || 'Không thể tải thông tin workspace.'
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
    return workspace.workspaceUsers || workspace.users || workspace.members || [];
  }, [workspace]);

  const existingUserIds = useMemo(
    () => members.map((m) => m.user?.id || m.userId).filter(Boolean),
    [members]
  );

  const currentUserRole = useMemo(() => {
    const directRole = workspace?.workspaceRole || workspace?.myRole;
    if (directRole) return directRole;
    const found = members.find(
      (m) => m.userId === user?.id || m.user?.id === user?.id || m.email === user?.email
    );
    return found?.workspaceRole;
  }, [workspace, members, user]);

  // Mana = Quản lý Workspace; member = Thành viên
  const isWsManager = isWorkspaceManager(currentUserRole);

  const filteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return members;
    const q = memberSearch.trim().toLowerCase();
    return members.filter(
      (m) =>
        m.fullName?.toLowerCase().includes(q) ||
        m.user?.fullName?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q) ||
        m.user?.email?.toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  const handleRemoveMember = (member: WorkspaceUser) => {
    if (!isWsManager) return;
    const targetUserId = member.user?.id || member.userId;
    const displayName = member.user?.fullName || member.fullName || 'thành viên này';

    Alert.alert(
      'Xóa thành viên',
      `Bạn có chắc chắn muốn xóa ${displayName} khỏi workspace?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            setRemovingUserId(targetUserId);
            try {
              await workspaceService.removeUser(workspaceId, targetUserId);
              await fetchData(true);
            } catch (err: any) {
              Alert.alert(
                'Không thể xóa thành viên',
                err?.response?.data?.message || err?.message || 'Đã có lỗi xảy ra.'
              );
            } finally {
              setRemovingUserId(null);
            }
          },
        },
      ]
    );
  };

  const renderHeader = () => (
    <View style={styles.headerWrap}>
      {/* Thẻ thông tin tổng quan Workspace */}
      <View style={styles.overviewCard}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="business" size={24} color="#1D4ED8" />
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.titleText} numberOfLines={2}>
              {workspace?.name || workspaceName}
            </Text>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.roleBadge,
                  isWsManager ? styles.roleBadgeManager : styles.roleBadgeMember,
                ]}
              >
                <Text
                  style={[
                    styles.roleBadgeText,
                    isWsManager ? styles.roleTextManager : styles.roleTextMember,
                  ]}
                >
                  {getWorkspaceRoleBadgeLabel(currentUserRole)}
                </Text>
              </View>
              <View style={styles.statusBadge}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>
                  {workspace?.isActive === 'inactive' || workspace?.status === 'inactive'
                    ? 'Tạm ngưng'
                    : 'Hoạt động'}
                </Text>
              </View>
            </View>
          </View>

          {/* Chỉ Mana được phép chỉnh sửa Workspace (không có ngưng hoạt động) */}
          {isWsManager && (
            <TouchableOpacity
              style={styles.editWsBtn}
              onPress={() => setEditModalVisible(true)}
            >
              <Ionicons name="create-outline" size={18} color="#1D4ED8" />
            </TouchableOpacity>
          )}
        </View>

        {workspace?.description ? (
          <Text style={styles.descText}>{workspace.description}</Text>
        ) : null}

        {workspace?.createdAt ? (
          <View style={styles.dateRow}>
            <Ionicons name="calendar-clear-outline" size={13} color="#94A3B8" />
            <Text style={styles.dateText}>
              Ngày tạo: {formatDate(workspace.createdAt)}
            </Text>
          </View>
        ) : null}

        {/* Thống kê nhanh */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name="people-outline" size={15} color="#0D9488" />
            <Text style={styles.statValue}>{members.length}</Text>
            <Text style={styles.statLabel}>Thành viên</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons name="videocam-outline" size={15} color="#1D4ED8" />
            <Text style={styles.statValue}>{meetingCount}</Text>
            <Text style={styles.statLabel}>Cuộc họp</Text>
          </View>
        </View>
      </View>

      {/* Tiêu đề & Thanh tìm kiếm thành viên */}
      <View style={styles.memberSectionHeader}>
        <Text style={styles.memberSectionTitle}>
          Thành viên hiện có ({filteredMembers.length})
        </Text>
      </View>

      <View style={styles.searchRowWithBtn}>
        <View style={[styles.searchBar, { flex: 1 }]}>
          <Ionicons name="search-outline" size={16} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm kiếm thành viên..."
            placeholderTextColor="#94A3B8"
            value={memberSearch}
            onChangeText={setMemberSearch}
          />
          {memberSearch ? (
            <TouchableOpacity onPress={() => setMemberSearch('')}>
              <Ionicons name="close-circle" size={16} color="#94A3B8" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Chỉ Mana mới có nút thêm thành viên */}
        {isWsManager && (
          <TouchableOpacity
            style={styles.addMemberBtn}
            onPress={() => setAddMemberModalVisible(true)}
          >
            <Ionicons name="person-add-outline" size={16} color="#FFFFFF" />
            <Text style={styles.addMemberBtnText}>Thêm</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderMemberItem = ({ item }: { item: WorkspaceUser }) => {
    const isMgr = isWorkspaceManager(item.workspaceRole);
    const targetUserId = item.user?.id || item.userId;
    const isSelf = targetUserId === user?.id || item.email === user?.email;
    const displayName = item.user?.fullName || item.fullName || 'Thành viên';
    const displayEmail = item.user?.email || item.email || '';
    const phoneNumber = item.user?.phoneNumber;
    const initial = displayName.charAt(0).toUpperCase();

    return (
      <View style={styles.memberCard}>
        <View style={styles.memberAvatar}>
          <Text style={styles.memberAvatarText}>{initial}</Text>
        </View>
        <View style={styles.memberInfo}>
          <View style={styles.memberNameRow}>
            <Text style={styles.memberName} numberOfLines={1}>
              {displayName}
            </Text>
            <View
              style={[
                styles.memberRoleBadge,
                isMgr ? styles.roleBadgeManager : styles.roleBadgeMember,
              ]}
            >
              <Text
                style={[
                  styles.memberRoleText,
                  isMgr ? styles.roleTextManager : styles.roleTextMember,
                ]}
              >
                {getWorkspaceRoleBadgeLabel(item.workspaceRole)}
              </Text>
            </View>
          </View>

          <Text style={styles.memberEmail} numberOfLines={1}>
            {displayEmail}
          </Text>

          {phoneNumber ? (
            <View style={styles.phoneRow}>
              <Ionicons name="call-outline" size={11} color="#64748B" />
              <Text style={styles.phoneText}>{phoneNumber}</Text>
            </View>
          ) : null}
        </View>

        {/* Chỉ Mana mới có quyền xóa thành viên (trừ chính mình) */}
        {isWsManager && !isSelf && (
          <TouchableOpacity
            style={styles.removeBtn}
            onPress={() => handleRemoveMember(item)}
            disabled={removingUserId === targetUserId}
          >
            {removingUserId === targetUserId ? (
              <ActivityIndicator size="small" color="#DC2626" />
            ) : (
              <Ionicons name="trash-outline" size={17} color="#DC2626" />
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title={workspace?.name || workspaceName || 'Chi tiết Workspace'}
        showBack
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#1D4ED8" />
          <Text style={styles.loadingText}>Đang tải thông tin workspace...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.id || item.userId}
          renderItem={renderMemberItem}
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
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="Không tìm thấy thành viên"
              description="Không có thành viên nào khớp với từ khóa tìm kiếm."
            />
          }
        />
      )}

      {/* Modals chỉ khả dụng cho role Mana */}
      <EditWorkspaceModal
        visible={editModalVisible}
        workspace={workspace}
        onClose={() => setEditModalVisible(false)}
        onSuccess={(updated) => {
          setWorkspace((prev) => (prev ? { ...prev, ...updated } : updated));
          fetchData(true);
        }}
      />

      <AddMemberModal
        visible={addMemberModalVisible}
        workspaceId={workspaceId}
        existingUserIds={existingUserIds}
        onClose={() => setAddMemberModalVisible(false)}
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
  listContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 10,
  },
  headerWrap: {
    gap: 12,
    marginBottom: 4,
  },
  overviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  headerInfo: {
    flex: 1,
    gap: 4,
  },
  titleText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  roleTextManager: {
    color: '#1D4ED8',
  },
  roleTextMember: {
    color: '#475569',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#047857',
  },
  editWsBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  descText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateText: {
    fontSize: 11.5,
    color: '#94A3B8',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginTop: 2,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 10.5,
    color: '#64748B',
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: '#E2E8F0',
  },
  memberSectionHeader: {
    marginTop: 2,
  },
  memberSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  searchRowWithBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  addMemberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 10,
  },
  addMemberBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  memberInfo: {
    flex: 1,
    gap: 3,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  memberEmail: {
    fontSize: 11.5,
    color: '#64748B',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  phoneText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  memberRoleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  memberRoleText: {
    fontSize: 10,
    fontWeight: '700',
  },
  removeBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
