import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Share,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppStackParamList } from '@/app/navigation/types';
import { useAuth } from '@/app/providers/AuthProvider';
import { profileUserService } from '../services/profileUserService';
import { colors } from '@/shared/theme/colors';
import { Badge } from '@/shared/components';
import { BASE_URL } from '@/shared/config/api';
import { formatDate } from '@/shared/utils/format';
import { getSystemRoleLabel } from '@/shared/utils/role';

type NavProp = NativeStackNavigationProp<AppStackParamList>;

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { user, logout, reloadUser } = useAuth();

  const [editModal, setEditModal] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || user?.phone || '');
  const [saving, setSaving] = useState(false);

  const openEditModal = () => {
    setFullName(user?.fullName || '');
    setPhoneNumber(user?.phoneNumber || user?.phone || '');
    setEditModal(true);
  };

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      Alert.alert('Thiếu thông tin', 'Họ và tên không được để trống.');
      return;
    }
    if (!user?.id) {
      Alert.alert('Lỗi', 'Không xác định được User ID.');
      return;
    }
    setSaving(true);
    try {
      await profileUserService.updateUser(user.id, {
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
      });
      await reloadUser();
      setEditModal(false);
      Alert.alert('Thành công', 'Đã cập nhật thông tin cá nhân.');
    } catch (err: any) {
      Alert.alert(
        'Cập nhật thất bại',
        err?.response?.data?.message || err?.message || 'Vui lòng thử lại sau.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUserId = async () => {
    if (!user?.id) return;
    try {
      await Share.share({ message: user.id });
    } catch {
      Alert.alert('User ID', user.id);
    }
  };

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất khỏi ICAMS?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.brandTag}>ACCOUNT & SETTINGS</Text>
        <Text style={styles.headerTitle}>Tài khoản cá nhân</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* User Summary Card */}
        <View style={styles.profileCard}>
          {user?.profilePicture ? (
            <Image source={{ uri: user.profilePicture }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarLarge}>
              <Text style={styles.avatarTextLarge}>
                {(user?.fullName || user?.email || 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          <Text style={styles.userName}>{user?.fullName || 'Người dùng ICAMS'}</Text>
          <Text style={styles.userEmail}>{user?.email || ''}</Text>
          {user?.phoneNumber || user?.phone ? (
            <Text style={styles.userPhone}>📞 {user?.phoneNumber || user?.phone}</Text>
          ) : null}
          <View style={styles.badgesRow}>
            <Badge label={getSystemRoleLabel(user?.role)} variant="primary" />
            {user?.createdAt ? (
              <Badge label={`Tham gia: ${formatDate(user.createdAt)}`} variant="neutral" />
            ) : null}
          </View>

          {user?.id ? (
            <TouchableOpacity style={styles.idPill} onPress={handleCopyUserId}>
              <Text style={styles.idText} numberOfLines={1}>
                ID: {user.id}
              </Text>
              <Ionicons name="copy-outline" size={14} color={colors.primary} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Action Menu */}
        <View style={styles.menuCard}>
          <TouchableOpacity style={styles.menuItem} onPress={openEditModal}>
            <View style={[styles.menuIconBox, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="person-outline" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuLabel}>Chỉnh sửa thông tin cá nhân</Text>
              <Text style={styles.menuSub}>Cập nhật họ tên, số điện thoại</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('RevisionList')}
          >
            <View style={[styles.menuIconBox, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="document-text-outline" size={18} color="#B45309" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuLabel}>Yêu cầu chỉnh sửa biên bản</Text>
              <Text style={styles.menuSub}>Theo dõi & duyệt các phiếu chỉnh sửa</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('ChangePassword')}
          >
            <View style={[styles.menuIconBox, { backgroundColor: colors.successBg }]}>
              <Ionicons name="lock-closed-outline" size={18} color="#047857" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuLabel}>Đổi mật khẩu</Text>
              <Text style={styles.menuSub}>Bảo mật tài khoản đăng nhập</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Đăng xuất tài khoản</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cập nhật hồ sơ</Text>
              <TouchableOpacity onPress={() => setEditModal(false)}>
                <Ionicons name="close" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Họ và tên *</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Nhập họ tên"
              placeholderTextColor={colors.input}
              value={fullName}
              onChangeText={setFullName}
            />

            <Text style={styles.inputLabel}>Số điện thoại</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Ví dụ: 0912345678"
              placeholderTextColor={colors.input}
              keyboardType="phone-pad"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSaveProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.saveText}>Lưu thay đổi</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.popover,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandTag: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 1.2,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.foreground,
    marginTop: 2,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  profileCard: {
    backgroundColor: colors.popover,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
    marginBottom: 12,
  },
  avatarTextLarge: {
    color: colors.primaryForeground,
    fontSize: 28,
    fontWeight: '800',
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.foreground,
  },
  userEmail: {
    fontSize: 13,
    color: colors.mutedForeground,
    marginTop: 3,
  },
  userPhone: {
    fontSize: 12,
    color: colors.mutedForeground,
    marginTop: 3,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  idPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    maxWidth: '90%',
  },
  idText: {
    fontSize: 11,
    color: colors.mutedForeground,
  },
  menuCard: {
    backgroundColor: colors.popover,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  menuIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.foreground,
  },
  menuSub: {
    fontSize: 12,
    color: colors.mutedForeground,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 64,
  },
  envCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  envText: {
    flex: 1,
    fontSize: 12,
    color: colors.mutedForeground,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 14,
    borderRadius: 12,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.error,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.popover,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.foreground,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.foreground,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.foreground,
    marginBottom: 14,
  },
  saveBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveText: {
    color: colors.primaryForeground,
    fontSize: 15,
    fontWeight: '600',
  },
});
