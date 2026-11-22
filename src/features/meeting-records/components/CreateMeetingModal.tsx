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
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { meetingService } from '../services/meetingService';

interface CreateMeetingModalProps {
  visible: boolean;
  onClose: () => void;
  workspaceId: string;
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
  onSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dayOffset, setDayOffset] = useState(0);
  const [hour, setHour] = useState(() => getDefaultStart().getHours());
  const [minute, setMinute] = useState(0);
  const [activePicker, setActivePicker] = useState<'date' | 'time' | null>(null);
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
    }
  }, [visible]);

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
      await meetingService.createMeeting({
        title: title.trim(),
        scheduledStart: selectedDateObj.toISOString(),
        description: description.trim() || undefined,
        workspaceId,
      });
      setTitle('');
      setDescription('');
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
      animationType="slide"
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
          <View
            style={[
              styles.modalCard,
              { paddingBottom: Math.max(22, insets.bottom + 12) },
            ]}
          >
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

              <Text style={[styles.inputLabel, { marginTop: 12 }]}>Mô tả nội dung</Text>
              <TextInput
                style={[styles.modalInput, styles.textArea]}
                placeholder="Nội dung, mục tiêu hoặc ghi chú cuộc họp..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />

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
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'flex-end',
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
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 18,
    maxHeight: '88%',
    width: '100%',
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
    minHeight: 74,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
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
});
