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
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { meetingService } from '../services/meetingService';
import { WorkspaceUser } from '@/features/workspaces/types';

type MeetingRoleKey = 'Participant' | 'Secretary' | 'Manager';

const ROLE_OPTIONS: { key: MeetingRoleKey; label: string }[] = [
  { key: 'Participant', label: 'Thành viên' },
  { key: 'Secretary', label: 'Thư ký' },
  { key: 'Manager', label: 'Host' },
];

interface CreateMeetingModalProps {
  visible: boolean;
  onClose: () => void;
  workspaceId: string;
  workspaceMembers?: WorkspaceUser[];
  onSuccess: () => void;
}

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const QUICK_TIMES = [
  { label: '08:30', hour: 8, minute: 30 },
  { label: '09:00', hour: 9, minute: 0 },
  { label: '10:00', hour: 10, minute: 0 },
  { label: '14:00', hour: 14, minute: 0 },
  { label: '15:30', hour: 15, minute: 30 },
  { label: '19:00', hour: 19, minute: 0 },
];

const getDefaultStart = () => {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d;
};

const pad2 = (n: number) => String(n).padStart(2, '0');

export const CreateMeetingModal: React.FC<CreateMeetingModalProps> = ({
  visible,
  onClose,
  workspaceId,
  workspaceMembers = [],
  onSuccess,
}) => {
  const { height } = useWindowDimensions();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dayOffset, setDayOffset] = useState(0);
  const [hour, setHour] = useState(() => getDefaultStart().getHours());
  const [minute, setMinute] = useState(0);
  const [activePicker, setActivePicker] = useState<'date' | 'time' | null>(null);
  const [assignments, setAssignments] = useState<Record<string, MeetingRoleKey>>({});
  const [memberSearch, setMemberSearch] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (visible) {
      const def = getDefaultStart();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const defDay = new Date(def);
      defDay.setHours(0, 0, 0, 0);
      const diffDays = Math.round(
        (defDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      setDayOffset(Math.max(0, diffDays));
      setHour(def.getHours());
      setMinute(def.getMinutes());
      setActivePicker(null);
      setAssignments({});
      setMemberSearch('');
    }
  }, [visible]);

  const normalizedMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const list = workspaceMembers
      .map((wm) => ({
        id: wm.user?.id || wm.userId,
        fullName: wm.user?.fullName || wm.fullName || 'Thành viên',
        email: wm.user?.email || wm.email || '',
      }))
      .filter((m) => Boolean(m.id));
    if (!q) return list;
    return list.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
    );
  }, [workspaceMembers, memberSearch]);

  const selectedCount = useMemo(
    () => Object.keys(assignments).length,
    [assignments]
  );

  const toggleMemberSelection = (userId: string) => {
    setAssignments((prev) => {
      const next = { ...prev };
      if (next[userId]) {
        delete next[userId];
      } else {
        next[userId] = 'Participant';
      }
      return next;
    });
  };

  const setMemberRole = (userId: string, role: MeetingRoleKey) => {
    setAssignments((prev) => {
      const next = { ...prev };
      // Giới hạn tối đa 1 Host và 1 Thư ký: nếu chọn cho người mới, chuyển người cũ về Thành viên
      if (role === 'Manager' || role === 'Secretary') {
        Object.keys(next).forEach((uid) => {
          if (uid !== userId && next[uid] === role) {
            next[uid] = 'Participant';
          }
        });
      }
      next[userId] = role;
      return next;
    });
  };

  const dateOptions = useMemo(() => {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    return Array.from({ length: 14 }, (_, idx) => {
      const d = new Date(base);
      d.setDate(base.getDate() + idx);
      let label = `${WEEKDAY_LABELS[d.getDay()]} ${pad2(d.getDate())}/${pad2(
        d.getMonth() + 1
      )}`;
      if (idx === 0) label = 'Hôm nay';
      else if (idx === 1) label = 'Ngày mai';
      return { offset: idx, label, date: d };
    });
  }, [visible]);

  const selectedDateObj = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d;
  }, [dayOffset, hour, minute]);

  const dateDisplayText = useMemo(() => {
    if (dayOffset === 0) {
      return `Hôm nay, ${pad2(selectedDateObj.getDate())}/${pad2(
        selectedDateObj.getMonth() + 1
      )}`;
    }
    if (dayOffset === 1) {
      return `Ngày mai, ${pad2(selectedDateObj.getDate())}/${pad2(
        selectedDateObj.getMonth() + 1
      )}`;
    }
    return `${WEEKDAY_LABELS[selectedDateObj.getDay()]}, ${pad2(
      selectedDateObj.getDate()
    )}/${pad2(selectedDateObj.getMonth() + 1)}/${selectedDateObj.getFullYear()}`;
  }, [dayOffset, selectedDateObj]);

  const adjustHour = (delta: number) => {
    setHour((prev) => (prev + delta + 24) % 24);
  };

  const adjustMinute = (delta: number) => {
    setMinute((prev) => (prev + delta + 60) % 60);
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tiêu đề cuộc họp.');
      return;
    }

    setCreating(true);
    try {
      const created = await meetingService.createMeeting({
        title: title.trim(),
        scheduledStart: selectedDateObj.toISOString(),
        description: description.trim() || undefined,
        workspaceId,
      });

      const entries = Object.entries(assignments);
      if (created?.id && entries.length > 0) {
        const results = await Promise.allSettled(
          entries.map(([userId, meetingRole]) =>
            meetingService.addMeetingUser(created.id, { userId, meetingRole })
          )
        );
        const failedCount = results.filter((r) => r.status === 'rejected').length;
        if (failedCount > 0) {
          Alert.alert(
            'Đã tạo cuộc họp',
            `Cuộc họp đã được tạo nhưng có ${failedCount}/${entries.length} thành viên chưa thể gán.`
          );
        }
      }

      setTitle('');
      setDescription('');
      setAssignments({});
      setMemberSearch('');
      onClose();
      onSuccess();
    } catch (err: any) {
      Alert.alert(
        'Không thể tạo cuộc họp',
        err?.response?.data?.message || err?.message || 'Đã có lỗi xảy ra.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <View style={[styles.modalCard, { maxHeight: Math.round(height * 0.88) }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <View style={styles.modalIconWrap}>
                  <Ionicons name="calendar-outline" size={18} color="#1D4ED8" />
                </View>
                <Text style={styles.modalTitle}>Tạo cuộc họp mới</Text>
              </View>
              <TouchableOpacity onPress={onClose} disabled={creating}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.inputLabel}>Tiêu đề cuộc họp *</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="Ví dụ: Sprint Review 24 & Kế hoạch Q4"
                placeholderTextColor="#94A3B8"
                value={title}
                onChangeText={setTitle}
              />

              {/* 1 hàng gọn chọn Ngày & Giờ */}
              <Text style={styles.inputLabel}>Thời gian bắt đầu *</Text>
              <View style={styles.dateTimeRow}>
                <TouchableOpacity
                  style={[
                    styles.pickerTrigger,
                    { flex: 1.45 },
                    activePicker === 'date' && styles.pickerTriggerActive,
                  ]}
                  onPress={() =>
                    setActivePicker((prev) => (prev === 'date' ? null : 'date'))
                  }
                  activeOpacity={0.8}
                >
                  <Ionicons name="calendar-outline" size={16} color="#1D4ED8" />
                  <Text style={styles.pickerTriggerText} numberOfLines={1}>
                    {dateDisplayText}
                  </Text>
                  <Ionicons
                    name={activePicker === 'date' ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color="#64748B"
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.pickerTrigger,
                    { flex: 1 },
                    activePicker === 'time' && styles.pickerTriggerActive,
                  ]}
                  onPress={() =>
                    setActivePicker((prev) => (prev === 'time' ? null : 'time'))
                  }
                  activeOpacity={0.8}
                >
                  <Ionicons name="time-outline" size={16} color="#1D4ED8" />
                  <Text style={styles.pickerTriggerText}>
                    {pad2(hour)}:{pad2(minute)}
                  </Text>
                  <Ionicons
                    name={activePicker === 'time' ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color="#64748B"
                  />
                </TouchableOpacity>
              </View>

              {/* Dropdown chọn ngày (chỉ hiện khi bấm vào Ngày) */}
              {activePicker === 'date' && (
                <View style={styles.dropdownBox}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.dateChipsRow}
                  >
                    {dateOptions.map((opt) => {
                      const active = opt.offset === dayOffset;
                      return (
                        <TouchableOpacity
                          key={opt.offset}
                          style={[styles.dateChip, active && styles.dateChipActive]}
                          onPress={() => {
                            setDayOffset(opt.offset);
                            setActivePicker(null);
                          }}
                        >
                          <Text
                            style={[
                              styles.dateChipText,
                              active && styles.dateChipTextActive,
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Dropdown chọn giờ (chỉ hiện khi bấm vào Giờ) */}
              {activePicker === 'time' && (
                <View style={styles.dropdownBox}>
                  <View style={styles.inlineStepperRow}>
                    <View style={styles.stepperGroup}>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => adjustHour(-1)}
                      >
                        <Ionicons name="remove" size={16} color="#1D4ED8" />
                      </TouchableOpacity>
                      <Text style={styles.stepVal}>{pad2(hour)}</Text>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => adjustHour(1)}
                      >
                        <Ionicons name="add" size={16} color="#1D4ED8" />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.colonText}>:</Text>

                    <View style={styles.stepperGroup}>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => adjustMinute(-5)}
                      >
                        <Ionicons name="remove" size={16} color="#1D4ED8" />
                      </TouchableOpacity>
                      <Text style={styles.stepVal}>{pad2(minute)}</Text>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() => adjustMinute(5)}
                      >
                        <Ionicons name="add" size={16} color="#1D4ED8" />
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      style={styles.doneTimeBtn}
                      onPress={() => setActivePicker(null)}
                    >
                      <Text style={styles.doneTimeText}>Xong</Text>
                    </TouchableOpacity>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.quickTimeRow}
                  >
                    {QUICK_TIMES.map((qt) => {
                      const active = hour === qt.hour && minute === qt.minute;
                      return (
                        <TouchableOpacity
                          key={qt.label}
                          style={[
                            styles.quickTimeChip,
                            active && styles.quickTimeChipActive,
                          ]}
                          onPress={() => {
                            setHour(qt.hour);
                            setMinute(qt.minute);
                            setActivePicker(null);
                          }}
                        >
                          <Text
                            style={[
                              styles.quickTimeText,
                              active && styles.quickTimeTextActive,
                            ]}
                          >
                            {qt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <Text style={[styles.inputLabel, { marginTop: 10 }]}>Mô tả nội dung</Text>
              <TextInput
                style={[styles.modalInput, styles.textArea]}
                placeholder="Nội dung, mục tiêu hoặc ghi chú cuộc họp..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />

              {workspaceMembers.length > 0 && (
                <View style={styles.assignSection}>
                  <View style={styles.assignHeader}>
                    <Text style={styles.inputLabel}>
                      Phân công thành viên ({selectedCount}/{workspaceMembers.length})
                    </Text>
                    <Text style={styles.assignHint}>Tối đa 1 Host & 1 Thư ký</Text>
                  </View>

                  {workspaceMembers.length > 4 && (
                    <View style={styles.memberSearchBox}>
                      <Ionicons name="search-outline" size={15} color="#94A3B8" />
                      <TextInput
                        style={styles.memberSearchInput}
                        placeholder="Tìm thành viên workspace..."
                        placeholderTextColor="#94A3B8"
                        value={memberSearch}
                        onChangeText={setMemberSearch}
                        autoCapitalize="none"
                      />
                      {memberSearch ? (
                        <TouchableOpacity onPress={() => setMemberSearch('')}>
                          <Ionicons name="close-circle" size={15} color="#94A3B8" />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  )}

                  <View style={styles.memberListBox}>
                    {normalizedMembers.map((m) => {
                      const assignedRole = assignments[m.id];
                      const isSelected = Boolean(assignedRole);
                      return (
                        <View
                          key={m.id}
                          style={[
                            styles.memberRowCard,
                            isSelected && styles.memberRowCardSelected,
                          ]}
                        >
                          <TouchableOpacity
                            style={styles.memberTopRow}
                            onPress={() => toggleMemberSelection(m.id)}
                            activeOpacity={0.75}
                          >
                            <Ionicons
                              name={isSelected ? 'checkbox' : 'square-outline'}
                              size={20}
                              color={isSelected ? '#1D4ED8' : '#94A3B8'}
                            />
                            <View style={styles.memberInfoCol}>
                              <Text style={styles.memberNameText} numberOfLines={1}>
                                {m.fullName}
                              </Text>
                              {m.email ? (
                                <Text style={styles.memberEmailText} numberOfLines={1}>
                                  {m.email}
                                </Text>
                              ) : null}
                            </View>
                          </TouchableOpacity>

                          {isSelected && (
                            <View style={styles.memberRoleRow}>
                              {ROLE_OPTIONS.map((opt) => {
                                const active = assignedRole === opt.key;
                                return (
                                  <TouchableOpacity
                                    key={opt.key}
                                    style={[
                                      styles.memberRoleChip,
                                      active && styles.memberRoleChipActive,
                                    ]}
                                    onPress={() => setMemberRole(m.id, opt.key)}
                                  >
                                    <Text
                                      style={[
                                        styles.memberRoleChipText,
                                        active && styles.memberRoleChipTextActive,
                                      ]}
                                    >
                                      {opt.label}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={creating}
              >
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleCreate}
                disabled={creating}
              >
                {creating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitText}>Tạo cuộc họp</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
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
    maxWidth: 480,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 20,
    width: '100%',
    maxHeight: '90%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  modalScroll: {
    width: '100%',
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: 6,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    marginBottom: 12,
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 11,
    height: 42,
    gap: 6,
  },
  pickerTriggerActive: {
    borderColor: '#1D4ED8',
    backgroundColor: '#EFF6FF',
  },
  pickerTriggerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  dropdownBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  dateChipsRow: {
    gap: 7,
  },
  dateChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  dateChipActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  dateChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  dateChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  inlineStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 9,
    padding: 3,
    gap: 6,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    minWidth: 24,
    textAlign: 'center',
  },
  colonText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#334155',
  },
  doneTimeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#1D4ED8',
  },
  doneTimeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  quickTimeRow: {
    gap: 7,
  },
  quickTimeChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickTimeChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#1D4ED8',
  },
  quickTimeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  quickTimeTextActive: {
    color: '#1D4ED8',
    fontWeight: '700',
  },
  textArea: {
    height: 78,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#475569',
  },
  submitBtn: {
    flex: 1.5,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
  },
  submitText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  assignSection: {
    marginTop: 12,
    gap: 8,
  },
  assignHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  assignHint: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  memberSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 9,
    paddingHorizontal: 10,
    height: 36,
  },
  memberSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  memberListBox: {
    gap: 6,
  },
  memberRowCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 9,
    gap: 7,
  },
  memberRowCardSelected: {
    backgroundColor: '#F0F7FF',
    borderColor: '#BFDBFE',
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberInfoCol: {
    flex: 1,
  },
  memberNameText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  memberEmailText: {
    fontSize: 11.5,
    color: '#64748B',
  },
  memberRoleRow: {
    flexDirection: 'row',
    gap: 6,
    paddingLeft: 28,
  },
  memberRoleChip: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  memberRoleChipActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  memberRoleChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  memberRoleChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
