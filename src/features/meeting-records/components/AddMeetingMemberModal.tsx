import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { meetingService } from '../services/meetingService';
import { MeetingRecordUser } from '../types';
import { WorkspaceUser } from '@/features/workspaces/types';
import {
  isMeetingManager,
  isMeetingSecretary,
} from '@/shared/utils/role';

interface AddMeetingMemberModalProps {
  visible: boolean;
  meetingId: string;
  meetingUsers?: MeetingRecordUser[];
  workspaceMembers?: WorkspaceUser[];
  isManager?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

type MeetingRoleKey = 'Participant' | 'Secretary' | 'Manager';

const ROLE_OPTIONS: {
  key: MeetingRoleKey;
  label: string;
}[] = [
  { key: 'Participant', label: 'Thành viên' },
  { key: 'Secretary', label: 'Thư ký' },
  { key: 'Manager', label: 'Host' },
];

const getRoleBadgeMeta = (role?: string) => {
  if (isMeetingManager(role)) {
    return { label: 'Host', bg: '#EFF6FF', border: '#BFDBFE', color: '#1D4ED8' };
  }
  if (isMeetingSecretary(role)) {
    return { label: 'Thư ký', bg: '#FAF5FF', border: '#E9D5FF', color: '#7E22CE' };
  }
  return { label: 'Thành viên', bg: '#F8FAFC', border: '#E2E8F0', color: '#475569' };
};

export const AddMeetingMemberModal: React.FC<AddMeetingMemberModalProps> = ({
  visible,
  meetingId,
  meetingUsers: initialMeetingUsers = [],
  workspaceMembers = [],
  isManager = false,
  onClose,
  onSuccess,
}) => {
  const { height } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState<'members' | 'add'>('members');
  const [query, setQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<MeetingRoleKey>('Participant');
  const [meetingUsers, setMeetingUsers] = useState<MeetingRecordUser[]>(initialMeetingUsers);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setSelectedRole('Participant');
      setActiveTab('members');
      return;
    }

    setMeetingUsers(initialMeetingUsers);
    let active = true;
    const loadCurrentUsers = async () => {
      setLoadingUsers(true);
      try {
        const list = await meetingService.getMeetingUsers(meetingId);
        if (active && Array.isArray(list)) {
          setMeetingUsers(list);
        }
      } catch {
        // Keep initial list on error
      } finally {
        if (active) setLoadingUsers(false);
      }
    };
    loadCurrentUsers();
    return () => {
      active = false;
    };
  }, [visible, meetingId]);

  const currentHost = useMemo(
    () => meetingUsers.find((u) => isMeetingManager(u.meetingRole)),
    [meetingUsers]
  );

  const currentSecretary = useMemo(
    () => meetingUsers.find((u) => isMeetingSecretary(u.meetingRole)),
    [meetingUsers]
  );

  const existingUserIdSet = useMemo(() => {
    const set = new Set<string>();
    meetingUsers.forEach((u) => {
      const id = u.user?.id || u.userId;
      if (id) set.add(id);
    });
    return set;
  }, [meetingUsers]);

  // Chỉ lấy thành viên thuộc workspace hiện tại chưa có trong cuộc họp
  const availableWorkspaceUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = workspaceMembers
      .map((wm) => ({
        id: wm.user?.id || wm.userId,
        fullName: wm.user?.fullName || wm.fullName || 'Thành viên',
        email: wm.user?.email || wm.email || '',
      }))
      .filter((u) => u.id && !existingUserIdSet.has(u.id));

    if (!q) return list;
    return list.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [workspaceMembers, existingUserIdSet, query]);

  const filteredMeetingUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return meetingUsers;
    return meetingUsers.filter((u) => {
      const name = (u.user?.fullName || u.fullName || '').toLowerCase();
      const email = (u.user?.email || u.email || '').toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [meetingUsers, query]);

  const refreshUsers = async () => {
    const latest = await meetingService.getMeetingUsers(meetingId);
    setMeetingUsers(latest);
    onSuccess();
  };

  const handleAssignWorkspaceUser = async (userId: string) => {
    if (selectedRole === 'Manager' && currentHost) {
      Alert.alert(
        'Đã có Host',
        'Cuộc họp chỉ được có tối đa 1 Host. Vui lòng chọn vai trò Thành viên hoặc đổi Host ở danh sách thành viên.'
      );
      return;
    }
    if (selectedRole === 'Secretary' && currentSecretary) {
      Alert.alert(
        'Đã có Thư ký',
        'Cuộc họp chỉ được có tối đa 1 Thư ký. Vui lòng chọn vai trò Thành viên hoặc đổi Thư ký ở danh sách thành viên.'
      );
      return;
    }

    setSubmittingId(userId);
    try {
      await meetingService.addMeetingUser(meetingId, {
        userId,
        meetingRole: selectedRole,
      });
      await refreshUsers();
      setSelectedRole('Participant');
      Alert.alert('Thành công', 'Đã thêm thành viên vào cuộc họp.');
    } catch (err: any) {
      Alert.alert(
        'Không thể thêm thành viên',
        err?.response?.data?.message ||
          err?.message ||
          'Vui lòng kiểm tra lại thông tin.'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const executeRoleUpdate = async (
    targetUserId: string,
    newRole: MeetingRoleKey,
    previousHolder?: MeetingRecordUser
  ) => {
    setSubmittingId(targetUserId);
    try {
      if (previousHolder) {
        const prevId = previousHolder.user?.id || previousHolder.userId;
        if (prevId && prevId !== targetUserId) {
          await meetingService.updateMeetingUserRole(meetingId, prevId, 'Participant');
        }
      }
      await meetingService.updateMeetingUserRole(meetingId, targetUserId, newRole);
      await refreshUsers();
    } catch (err: any) {
      Alert.alert(
        'Không thể đổi vai trò',
        err?.response?.data?.message || err?.message || 'Đã có lỗi xảy ra.'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleChangeMemberRole = (
    member: MeetingRecordUser,
    newRole: MeetingRoleKey
  ) => {
    if (!isManager) return;
    const targetUserId = member.user?.id || member.userId;
    if (!targetUserId) return;

    const currentRoleNormalized: MeetingRoleKey = isMeetingManager(member.meetingRole)
      ? 'Manager'
      : isMeetingSecretary(member.meetingRole)
        ? 'Secretary'
        : 'Participant';

    if (currentRoleNormalized === newRole) return;

    if (newRole === 'Manager' && currentHost) {
      const prevId = currentHost.user?.id || currentHost.userId;
      if (prevId && prevId !== targetUserId) {
        const prevName =
          currentHost.user?.fullName || currentHost.fullName || 'thành viên hiện tại';
        const targetName =
          member.user?.fullName || member.fullName || 'thành viên này';
        Alert.alert(
          'Chuyển quyền Host',
          `${prevName} đang là Host. Bạn muốn chuyển quyền Host sang ${targetName}?`,
          [
            { text: 'Hủy', style: 'cancel' },
            {
              text: 'Đồng ý',
              onPress: () => executeRoleUpdate(targetUserId, 'Manager', currentHost),
            },
          ]
        );
        return;
      }
    }

    if (newRole === 'Secretary' && currentSecretary) {
      const prevId = currentSecretary.user?.id || currentSecretary.userId;
      if (prevId && prevId !== targetUserId) {
        const prevName =
          currentSecretary.user?.fullName ||
          currentSecretary.fullName ||
          'thành viên hiện tại';
        const targetName =
          member.user?.fullName || member.fullName || 'thành viên này';
        Alert.alert(
          'Chuyển quyền Thư ký',
          `${prevName} đang là Thư ký. Bạn muốn chuyển quyền Thư ký sang ${targetName}?`,
          [
            { text: 'Hủy', style: 'cancel' },
            {
              text: 'Đồng ý',
              onPress: () =>
                executeRoleUpdate(targetUserId, 'Secretary', currentSecretary),
            },
          ]
        );
        return;
      }
    }

    executeRoleUpdate(targetUserId, newRole);
  };

  const handleRemoveMember = (member: MeetingRecordUser) => {
    if (!isManager) return;
    const targetUserId = member.user?.id || member.userId;
    if (!targetUserId) return;
    const name = member.user?.fullName || member.fullName || 'thành viên này';

    Alert.alert(
      'Xóa khỏi cuộc họp',
      `Bạn có chắc muốn xóa ${name} khỏi cuộc họp?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            setSubmittingId(targetUserId);
            try {
              await meetingService.removeMeetingUser(meetingId, targetUserId);
              await refreshUsers();
            } catch (err: any) {
              Alert.alert(
                'Không thể xóa',
                err?.response?.data?.message || err?.message || 'Đã có lỗi xảy ra.'
              );
            } finally {
              setSubmittingId(null);
            }
          },
        },
      ]
    );
  };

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
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <View style={[styles.card, { maxHeight: Math.round(height * 0.85) }]}>
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <View style={styles.iconWrap}>
                  <Ionicons name="people-outline" size={18} color="#1D4ED8" />
                </View>
                <Text style={styles.title}>Thành viên cuộc họp</Text>
              </View>
              <TouchableOpacity onPress={onClose} disabled={Boolean(submittingId)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Tabs */}
            <View style={styles.tabsRow}>
              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'members' && styles.tabBtnActive]}
                onPress={() => setActiveTab('members')}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === 'members' && styles.tabTextActive,
                  ]}
                >
                  Trong cuộc họp ({meetingUsers.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabBtn, activeTab === 'add' && styles.tabBtnActive]}
                onPress={() => setActiveTab('add')}
              >
                <Text
                  style={[styles.tabText, activeTab === 'add' && styles.tabTextActive]}
                >
                  Thêm từ Workspace ({availableWorkspaceUsers.length})
                </Text>
              </TouchableOpacity>
            </View>

            {/* Search bar */}
            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={16} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Tìm theo tên hoặc email..."
                placeholderTextColor="#94A3B8"
                value={query}
                onChangeText={setQuery}
                autoCapitalize="none"
              />
              {query ? (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Ionicons name="close-circle" size={16} color="#94A3B8" />
                </TouchableOpacity>
              ) : null}
            </View>

            {activeTab === 'add' && (
              <>
                <Text style={styles.label}>
                  Chọn vai trò khi thêm (tối đa 1 Host & 1 Thư ký)
                </Text>
                <View style={styles.roleRow}>
                  {ROLE_OPTIONS.map((role) => {
                    const active = selectedRole === role.key;
                    const disabled =
                      (role.key === 'Manager' && Boolean(currentHost)) ||
                      (role.key === 'Secretary' && Boolean(currentSecretary));

                    return (
                      <TouchableOpacity
                        key={role.key}
                        style={[
                          styles.roleChip,
                          active && styles.roleChipActive,
                          disabled && styles.roleChipDisabled,
                        ]}
                        onPress={() => {
                          if (!disabled) setSelectedRole(role.key);
                        }}
                        disabled={disabled}
                      >
                        <Text
                          style={[
                            styles.roleChipText,
                            active && styles.roleChipTextActive,
                            disabled && styles.roleChipTextDisabled,
                          ]}
                        >
                          {role.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <View style={styles.listContainer}>
              {loadingUsers && meetingUsers.length === 0 ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="small" color="#1D4ED8" />
                  <Text style={styles.hintText}>Đang tải danh sách thành viên...</Text>
                </View>
              ) : activeTab === 'members' ? (
                <FlatList
                  data={filteredMeetingUsers}
                  keyExtractor={(item, idx) => item.id || item.userId || String(idx)}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => {
                    const uid = item.user?.id || item.userId;
                    const name = item.user?.fullName || item.fullName || 'Thành viên';
                    const email = item.user?.email || item.email || '';
                    const badge = getRoleBadgeMeta(item.meetingRole);
                    const isBusy = submittingId === uid;
                    const currentRoleKey: MeetingRoleKey = isMeetingManager(
                      item.meetingRole
                    )
                      ? 'Manager'
                      : isMeetingSecretary(item.meetingRole)
                        ? 'Secretary'
                        : 'Participant';

                    return (
                      <View style={styles.memberCard}>
                        <View style={styles.userRow}>
                          <View style={styles.userAvatar}>
                            <Text style={styles.userAvatarText}>
                              {(name || email || 'U').charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <View style={styles.userInfo}>
                            <Text style={styles.userName} numberOfLines={1}>
                              {name}
                            </Text>
                            {email ? (
                              <Text style={styles.userEmail} numberOfLines={1}>
                                {email}
                              </Text>
                            ) : null}
                          </View>
                          <View
                            style={[
                              styles.roleBadge,
                              { backgroundColor: badge.bg, borderColor: badge.border },
                            ]}
                          >
                            <Text style={[styles.roleBadgeText, { color: badge.color }]}>
                              {badge.label}
                            </Text>
                          </View>
                          {isManager && (
                            <TouchableOpacity
                              style={styles.removeBtn}
                              onPress={() => handleRemoveMember(item)}
                              disabled={Boolean(submittingId)}
                            >
                              <Ionicons name="trash-outline" size={16} color="#EF4444" />
                            </TouchableOpacity>
                          )}
                        </View>

                        {isManager && (
                          <View style={styles.roleSwitchRow}>
                            {isBusy ? (
                              <ActivityIndicator size="small" color="#1D4ED8" />
                            ) : (
                              ROLE_OPTIONS.map((opt) => {
                                const selected = currentRoleKey === opt.key;
                                return (
                                  <TouchableOpacity
                                    key={opt.key}
                                    style={[
                                      styles.miniRoleChip,
                                      selected && styles.miniRoleChipActive,
                                    ]}
                                    onPress={() => handleChangeMemberRole(item, opt.key)}
                                    disabled={Boolean(submittingId) || selected}
                                  >
                                    <Text
                                      style={[
                                        styles.miniRoleText,
                                        selected && styles.miniRoleTextActive,
                                      ]}
                                    >
                                      {opt.label}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })
                            )}
                          </View>
                        )}
                      </View>
                    );
                  }}
                  ListEmptyComponent={
                    <View style={styles.centerBox}>
                      <Text style={styles.hintText}>
                        Chưa có thành viên nào trong cuộc họp này.
                      </Text>
                    </View>
                  }
                />
              ) : (
                <FlatList
                  data={availableWorkspaceUsers}
                  keyExtractor={(item) => item.id}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <View style={styles.userRow}>
                      <View style={styles.userAvatar}>
                        <Text style={styles.userAvatarText}>
                          {(item.fullName || item.email || 'U').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.userInfo}>
                        <Text style={styles.userName} numberOfLines={1}>
                          {item.fullName || 'Thành viên'}
                        </Text>
                        <Text style={styles.userEmail} numberOfLines={1}>
                          {item.email}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.addBtn}
                        onPress={() => handleAssignWorkspaceUser(item.id)}
                        disabled={Boolean(submittingId)}
                      >
                        {submittingId === item.id ? (
                          <ActivityIndicator size="small" color="#1D4ED8" />
                        ) : (
                          <Text style={styles.addBtnText}>Thêm</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                  ListEmptyComponent={
                    <View style={styles.centerBox}>
                      <Text style={styles.hintText}>
                        Tất cả thành viên trong workspace đều đã tham gia cuộc họp này.
                      </Text>
                    </View>
                  }
                />
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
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
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  keyboardView: {
    width: '100%',
    maxWidth: 460,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#1D4ED8',
    fontWeight: '700',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  roleChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  roleChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#1D4ED8',
  },
  roleChipDisabled: {
    opacity: 0.45,
  },
  roleChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  roleChipTextActive: {
    color: '#1D4ED8',
    fontWeight: '700',
  },
  roleChipTextDisabled: {
    color: '#94A3B8',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 11,
    height: 40,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  listContainer: {
    maxHeight: 280,
    minHeight: 160,
  },
  centerBox: {
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  hintText: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  memberCard: {
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  userAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  userInfo: {
    flex: 1,
    gap: 1,
  },
  userName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  userEmail: {
    fontSize: 11.5,
    color: '#64748B',
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  removeBtn: {
    padding: 5,
  },
  roleSwitchRow: {
    flexDirection: 'row',
    gap: 6,
    paddingLeft: 44,
  },
  miniRoleChip: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  miniRoleChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#1D4ED8',
  },
  miniRoleText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  miniRoleTextActive: {
    color: '#1D4ED8',
    fontWeight: '700',
  },
  addBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  addBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1D4ED8',
  },
});
