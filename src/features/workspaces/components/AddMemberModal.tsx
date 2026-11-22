import React, { useEffect, useState } from 'react';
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
import { workspaceService } from '../services/workspaceService';
import { SystemUserOption } from '../types';

interface AddMemberModalProps {
  visible: boolean;
  workspaceId: string;
  existingUserIds: string[];
  onClose: () => void;
  onSuccess: () => void;
}

export const AddMemberModal: React.FC<AddMemberModalProps> = ({
  visible,
  workspaceId,
  existingUserIds,
  onClose,
  onSuccess,
}) => {
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<SystemUserOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setQuery('');
      return;
    }
    let active = true;
    const loadUsers = async () => {
      setSearching(true);
      const list = await workspaceService.searchUsers(query.trim() || undefined);
      if (active) {
        setUsers(list.filter((u) => !existingUserIds.includes(u.id)));
        setSearching(false);
      }
    };
    const timer = setTimeout(loadUsers, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [visible, query, existingUserIds]);

  const handleAssignUser = async (userId?: string, email?: string) => {
    setSubmittingId(userId || email || 'email');
    try {
      await workspaceService.assignUser(workspaceId, {
        ...(userId ? { userId } : { email }),
        workspaceRole: 'member',
      });
      Alert.alert('Thành công', 'Đã thêm thành viên vào workspace.');
      onSuccess();
      onClose();
    } catch (err: any) {
      Alert.alert(
        'Không thể thêm thành viên',
        err?.response?.data?.message || err?.message || 'Vui lòng kiểm tra lại thông tin.'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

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
          <View style={[styles.card, { maxHeight: Math.round(height * 0.84) }]}>
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <View style={styles.iconWrap}>
                  <Ionicons name="person-add-outline" size={18} color="#1D4ED8" />
                </View>
                <Text style={styles.title}>Thêm thành viên</Text>
              </View>
              <TouchableOpacity onPress={onClose} disabled={Boolean(submittingId)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.fixedRoleNotice}>
              <Ionicons name="person-outline" size={14} color="#1D4ED8" />
              <Text style={styles.fixedRoleText}>
                Vai trò được thêm: Thành viên (mỗi workspace chỉ có 1 Mana)
              </Text>
            </View>

            <Text style={styles.label}>Tìm theo tên hoặc nhập Email</Text>
            <View style={styles.searchBar}>
              <Ionicons name="search-outline" size={16} color="#94A3B8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Ví dụ: name@gmail.com hoặc tên..."
                placeholderTextColor="#94A3B8"
                value={query}
                onChangeText={setQuery}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              {query ? (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Ionicons name="close-circle" size={16} color="#94A3B8" />
                </TouchableOpacity>
              ) : null}
            </View>

            {isValidEmail(query) && (
              <TouchableOpacity
                style={styles.directEmailBtn}
                onPress={() => handleAssignUser(undefined, query.trim())}
                disabled={Boolean(submittingId)}
              >
                {submittingId === query.trim() ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="mail-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.directEmailText}>
                      Thêm trực tiếp email "{query.trim()}"
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <View style={styles.listContainer}>
              {searching ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="small" color="#1D4ED8" />
                  <Text style={styles.hintText}>Đang tìm người dùng...</Text>
                </View>
              ) : (
                <FlatList
                  data={users}
                  keyExtractor={(item) => item.id}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <View style={styles.userRow}>
                      <View style={styles.userAvatar}>
                        <Text style={styles.userAvatarText}>
                          {(item.fullName || item.email).charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.userInfo}>
                        <Text style={styles.userName} numberOfLines={1}>
                          {item.fullName || 'Người dùng'}
                        </Text>
                        <Text style={styles.userEmail} numberOfLines={1}>
                          {item.email}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.addBtn}
                        onPress={() => handleAssignUser(item.id)}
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
                        {query.trim()
                          ? 'Không tìm thấy người dùng phù hợp. Bạn có thể nhập đầy đủ email để thêm trực tiếp.'
                          : 'Nhập tên hoặc email để tìm kiếm thành viên.'}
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
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 10,
    width: '100%',
  },
  fixedRoleNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  fixedRoleText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#1D4ED8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    marginTop: 2,
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  roleChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
  },
  roleChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#1D4ED8',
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 42,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
  },
  directEmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1D4ED8',
    paddingVertical: 10,
    borderRadius: 10,
  },
  directEmailText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  listContainer: {
    minHeight: 160,
    maxHeight: 280,
  },
  centerBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
  },
  hintText: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  userAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
    gap: 2,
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
  addBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
});
