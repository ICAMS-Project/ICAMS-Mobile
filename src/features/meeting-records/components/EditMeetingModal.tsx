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
import { MeetingRecord } from '../types';
import { parseServerDate } from '@/shared/utils/format';

interface EditMeetingModalProps {
  visible: boolean;
  meeting: MeetingRecord | null;
  onClose: () => void;
  onSuccess: (updated: MeetingRecord) => void;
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

const pad2 = (n: number) => String(n).padStart(2, '0');

export const EditMeetingModal: React.FC<EditMeetingModalProps> = ({
  visible,
  meeting,
  onClose,
  onSuccess,
}) => {
  const { height } = useWindowDimensions();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [activePicker, setActivePicker] = useState<'date' | 'time' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && meeting) {
      setTitle(meeting.title || '');
      setDescription(meeting.description || '');
      setLocation(meeting.location || '');
      const parsed = meeting.scheduledStart
        ? parseServerDate(meeting.scheduledStart)
        : null;
      const base = parsed || new Date();
      const dayOnly = new Date(base);
      dayOnly.setHours(0, 0, 0, 0);
      setSelectedDate(dayOnly);
      setHour(base.getHours());
      setMinute(base.getMinutes());
      setActivePicker(null);
    }
  }, [visible, meeting]);

  const shiftDay = (delta: number) => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + delta);
      return next;
    });
  };

  const adjustHour = (delta: number) => {
    setHour((prev) => (prev + delta + 24) % 24);
  };

  const adjustMinute = (delta: number) => {
    setMinute((prev) => (prev + delta + 60) % 60);
  };

  const finalDateObj = useMemo(() => {
    const d = new Date(selectedDate);
    d.setHours(hour, minute, 0, 0);
    return d;
  }, [selectedDate, hour, minute]);

  const dateDisplayText = useMemo(() => {
    return `${WEEKDAY_LABELS[selectedDate.getDay()]}, ${pad2(
      selectedDate.getDate()
    )}/${pad2(selectedDate.getMonth() + 1)}/${selectedDate.getFullYear()}`;
  }, [selectedDate]);

  const handleSave = async () => {
    if (!meeting) return;
    if (!title.trim()) {
      Alert.alert('Thiếu thông tin', 'Tiêu đề cuộc họp không được để trống.');
      return;
    }

    setSaving(true);
    try {
      const updated = await meetingService.updateMeeting(meeting.id, {
        title: title.trim(),
        description: description.trim(),
        scheduledStart: finalDateObj.toISOString(),
        ...(location.trim() ? { location: location.trim() } : {}),
      });
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      Alert.alert(
        'Không thể cập nhật',
        err?.response?.data?.message ||
          err?.message ||
          'Đã có lỗi xảy ra khi cập nhật cuộc họp.'
      );
    } finally {
      setSaving(false);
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
                  <Ionicons name="pencil-outline" size={18} color="#1D4ED8" />
                </View>
                <Text style={styles.headerTitle}>Chỉnh sửa cuộc họp</Text>
              </View>
              <TouchableOpacity onPress={onClose} disabled={saving}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}
            >
              <Text style={styles.label}>Tiêu đề cuộc họp *</Text>
              <TextInput
                style={styles.input}
                placeholder="Nhập tiêu đề cuộc họp..."
                placeholderTextColor="#94A3B8"
                value={title}
                onChangeText={setTitle}
              />

              <Text style={styles.label}>Thời gian bắt đầu *</Text>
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

              {activePicker === 'date' && (
                <View style={styles.dropdownBox}>
                  <View style={styles.inlineStepperRow}>
                    <TouchableOpacity
                      style={styles.dayShiftBtn}
                      onPress={() => shiftDay(-1)}
                    >
                      <Ionicons name="chevron-back" size={16} color="#1D4ED8" />
                      <Text style={styles.dayShiftText}>-1 ngày</Text>
                    </TouchableOpacity>

                    <Text style={styles.dayCurrentText}>{dateDisplayText}</Text>

                    <TouchableOpacity
                      style={styles.dayShiftBtn}
                      onPress={() => shiftDay(1)}
                    >
                      <Text style={styles.dayShiftText}>+1 ngày</Text>
                      <Ionicons name="chevron-forward" size={16} color="#1D4ED8" />
                    </TouchableOpacity>
                  </View>
                </View>
              )}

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

              <Text style={styles.label}>Địa điểm</Text>
              <TextInput
                style={styles.input}
                placeholder="Ví dụ: Phòng họp A1 hoặc Google Meet"
                placeholderTextColor="#94A3B8"
                value={location}
                onChangeText={setLocation}
              />

              <Text style={styles.label}>Mô tả</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Nhập mô tả hoặc nội dung cuộc họp..."
                placeholderTextColor="#94A3B8"
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </ScrollView>

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                disabled={saving}
              >
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveText}>Lưu thay đổi</Text>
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
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  scrollContent: {
    gap: 8,
    paddingBottom: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    marginTop: 4,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  textArea: {
    minHeight: 76,
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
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
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  inlineStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayShiftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  dayShiftText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  dayCurrentText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  stepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 4,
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
    fontWeight: '700',
    color: '#475569',
  },
  doneTimeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#1D4ED8',
  },
  doneTimeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  quickTimeRow: {
    gap: 6,
  },
  quickTimeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickTimeChipActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  quickTimeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  quickTimeTextActive: {
    color: '#FFFFFF',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  saveBtn: {
    flex: 1.5,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
