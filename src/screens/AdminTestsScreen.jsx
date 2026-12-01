import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';

function formatLocalDT(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function parseLocalDT(str) {
  const clean = String(str || '').trim().replace('T', ' ');
  const m = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})$/);
  if (!m) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export default function AdminTestsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [tests, setTests] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [editingTest, setEditingTest] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    isActive: true,
    questionCount: 0,
    perQuestionSeconds: 60,
    marksCorrect: 1,
    testMode: 'practice',
    startTimeStr: '',
    endTimeStr: '',
  });
  const [reEnableTarget, setReEnableTarget] = useState(null);
  const [reEnableMins, setReEnableMins] = useState('60');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/api/admin/tests', { token });
      setTests(res.tests || []);
    } catch (err) {
      setError(err?.message || 'Failed to load tests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const deleteTest = (id) => {
    Alert.alert('Delete Test', 'Delete this test?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await apiFetch(`/api/admin/tests/${id}`, { token, method: 'DELETE' });
            load();
          } catch (err) {
            Alert.alert('Error', err?.message || 'Failed to delete test');
          }
        }
      }
    ]);
  };

  const toggleTestActive = async (t) => {
    try {
      const targetId = t.uniqueId || (t.exam && t.exam !== 'agri' ? `${t.exam}_${t.id}` : t.id);
      await apiFetch(`/api/admin/tests/${targetId}`, {
        token,
        method: 'PUT',
        body: { isActive: !t.isActive },
      });
      load();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update status');
    }
  };

  const handleEditClick = (t) => {
    setEditingTest(t);
    setEditForm({
      title: t.title,
      isActive: t.isActive,
      questionCount: t.questionCount,
      perQuestionSeconds: t.perQuestionSeconds,
      marksCorrect: t.marksCorrect,
      testMode: t.testMode || 'practice',
      startTimeStr: formatLocalDT(t.startTime) || formatLocalDT(new Date()),
      endTimeStr: formatLocalDT(t.endTime) || formatLocalDT(new Date(Date.now() + 60 * 60 * 1000)),
    });
  };

  const saveEdit = async () => {
    if (!editingTest) return;
    setSaving(true);
    try {
      const targetId = editingTest.uniqueId || (editingTest.exam && editingTest.exam !== 'agri' ? `${editingTest.exam}_${editingTest.id}` : editingTest.id);
      const parsedStart = editForm.testMode === 'live_proctored' ? parseLocalDT(editForm.startTimeStr) : null;
      const parsedEnd = editForm.testMode === 'live_proctored' ? parseLocalDT(editForm.endTimeStr) : null;
      await apiFetch(`/api/admin/tests/${targetId}`, {
        token,
        method: 'PUT',
        body: {
          title: editForm.title,
          isActive: editForm.isActive,
          questionCount: editForm.questionCount,
          perQuestionSeconds: editForm.perQuestionSeconds,
          marksCorrect: editForm.marksCorrect,
          testMode: editForm.testMode,
          startTime: parsedStart ? parsedStart.toISOString() : null,
          endTime: parsedEnd ? parsedEnd.toISOString() : null,
        },
      });
      setEditingTest(null);
      load();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update test');
    } finally {
      setSaving(false);
    }
  };

  const confirmReEnable = async () => {
    if (!reEnableTarget) return;
    const mins = Number(reEnableMins);
    if (!Number.isFinite(mins) || mins <= 0) {
      Alert.alert('Invalid Duration', 'Please enter duration in minutes (e.g. 60).');
      return;
    }
    setSaving(true);
    try {
      const targetId = reEnableTarget.uniqueId || (reEnableTarget.exam && reEnableTarget.exam !== 'agri' ? `${reEnableTarget.exam}_${reEnableTarget.id}` : reEnableTarget.id);
      await apiFetch(`/api/admin/tests/${targetId}`, {
        token,
        method: 'PUT',
        body: { reEnableMinutes: mins },
      });
      setReEnableTarget(null);
      load();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to re-enable test');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Tests</Text>
            <TouchableOpacity style={styles.btnPrimarySmall} onPress={() => router.push('/admin/test-builder')}>
              <Text style={styles.btnPrimarySmallText}>Add Test (Builder)</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.cardBody}>
            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {loading ? (
              <ActivityIndicator size="large" color="#4f46e5" style={{ marginVertical: 40 }} />
            ) : tests.length === 0 ? (
              <Text style={styles.emptyText}>No tests found.</Text>
            ) : (
              <View style={styles.list}>
                {tests.map((t) => (
                  <View key={t.id} style={styles.testItem}>
                    <View style={styles.testInfo}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                        <View
                          style={{
                            backgroundColor: t.testMode === 'live_proctored' ? '#fee2e2' : '#e0f2fe',
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 8,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10.5,
                              fontWeight: '800',
                              color: t.testMode === 'live_proctored' ? '#b91c1c' : '#0369a1',
                            }}
                          >
                            {t.testMode === 'live_proctored' ? '📹 LIVE PROCTORED' : '📝 PRACTICE TEST'}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.testTitle}>{t.displayTitle || t.title}</Text>
                      <Text style={styles.testMeta}>Questions: {t.questionCount} • {t.perQuestionSeconds}s • +{t.marksCorrect}</Text>
                      {t.testMode === 'live_proctored' && (t.startTime || t.endTime) && (
                        <Text style={{ fontSize: 11, color: '#991b1b', fontWeight: '600', marginTop: 3 }}>
                          Window: {formatLocalDT(t.startTime)} → {formatLocalDT(t.endTime)}
                        </Text>
                      )}
                    </View>
                    <View style={styles.testActions}>
                      <TouchableOpacity
                        onPress={() => toggleTestActive(t)}
                        style={[styles.badge, t.isActive ? styles.badgeSuccess : styles.badgeInactive]}
                      >
                        <Text style={[styles.badgeText, t.isActive ? styles.badgeSuccessText : styles.badgeInactiveText]}>
                          {t.isActive ? 'active • Tap to Inactive' : 'inactive • Tap to Active'}
                        </Text>
                      </TouchableOpacity>
                      <View style={styles.btnRow}>
                        {t.testMode === 'live_proctored' && (
                          <TouchableOpacity
                            style={[styles.btnAction, { backgroundColor: '#dcfce7' }]}
                            onPress={() => {
                              setReEnableTarget(t);
                              setReEnableMins('60');
                            }}
                          >
                            <Text style={[styles.btnActionText, { color: '#047857' }]}>🔄 Re-enable</Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity style={styles.btnAction} onPress={() => handleEditClick(t)}>
                          <Text style={styles.btnActionText}>Edit Details</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.btnActionBlue}
                          onPress={() => router.push(`/admin/tests/${t.uniqueId || (t.exam && t.exam !== 'agri' ? `${t.exam}_${t.id}` : t.id)}/questions`)}
                        >
                          <Text style={styles.btnActionBlueText}>Edit Questions</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.btnActionRed}
                          onPress={() => deleteTest(t.uniqueId || (t.exam && t.exam !== 'agri' ? `${t.exam}_${t.id}` : t.id))}
                        >
                          <Text style={styles.btnActionRedText}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        <Modal visible={!!editingTest} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Edit Test Details</Text>

              <Text style={styles.label}>Title</Text>
              <TextInput style={styles.input} value={editForm.title} onChangeText={(v) => setEditForm({ ...editForm, title: v })} />

              <View style={styles.switchRow}>
                <Text style={styles.label}>Active</Text>
                <TouchableOpacity
                  style={[styles.checkbox, editForm.isActive && styles.checkboxActive]}
                  onPress={() => setEditForm({ ...editForm, isActive: !editForm.isActive })}
                >
                  {editForm.isActive && <Text style={styles.checkboxTick}>✓</Text>}
                </TouchableOpacity>
              </View>

              <View style={styles.grid2}>
                <View style={styles.gridItem}>
                  <Text style={styles.label}>Question Count</Text>
                  <TextInput style={styles.input} value={String(editForm.questionCount)} onChangeText={(v) => setEditForm({ ...editForm, questionCount: parseInt(v) || 0 })} keyboardType="numeric" />
                </View>
                <View style={styles.gridItem}>
                  <Text style={styles.label}>Seconds / Qstn</Text>
                  <TextInput style={styles.input} value={String(editForm.perQuestionSeconds)} onChangeText={(v) => setEditForm({ ...editForm, perQuestionSeconds: parseInt(v) || 0 })} keyboardType="numeric" />
                </View>
              </View>

              <Text style={styles.label}>Marks for Correct (+)</Text>
              <TextInput style={styles.input} value={String(editForm.marksCorrect)} onChangeText={(v) => setEditForm({ ...editForm, marksCorrect: parseFloat(v) || 0 })} keyboardType="numeric" />

              <Text style={styles.label}>Test Mode</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => setEditForm({ ...editForm, testMode: 'practice' })}
                  style={[styles.btnAction, { flex: 1, alignItems: 'center', backgroundColor: editForm.testMode === 'practice' ? '#0f172a' : '#f1f5f9' }]}
                >
                  <Text style={{ fontWeight: '700', fontSize: 12, color: editForm.testMode === 'practice' ? '#fff' : '#334155' }}>📝 Practice</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setEditForm({ ...editForm, testMode: 'live_proctored' })}
                  style={[styles.btnAction, { flex: 1, alignItems: 'center', backgroundColor: editForm.testMode === 'live_proctored' ? '#dc2626' : '#f1f5f9' }]}
                >
                  <Text style={{ fontWeight: '700', fontSize: 12, color: editForm.testMode === 'live_proctored' ? '#fff' : '#334155' }}>📹 Live Proctored</Text>
                </TouchableOpacity>
              </View>

              {editForm.testMode === 'live_proctored' && (
                <>
                  <Text style={styles.label}>Start Time (YYYY-MM-DD HH:MM)</Text>
                  <TextInput style={styles.input} value={editForm.startTimeStr} onChangeText={(v) => setEditForm({ ...editForm, startTimeStr: v })} />
                  <Text style={styles.label}>End Time (YYYY-MM-DD HH:MM)</Text>
                  <TextInput style={styles.input} value={editForm.endTimeStr} onChangeText={(v) => setEditForm({ ...editForm, endTimeStr: v })} />
                </>
              )}

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.btnGhost} onPress={() => setEditingTest(null)} disabled={saving}>
                  <Text style={styles.btnGhostText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnPrimary} onPress={saveEdit} disabled={saving}>
                  <Text style={styles.btnPrimaryText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={!!reEnableTarget} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Re-enable Live Test</Text>
              <Text style={{ fontSize: 12.5, color: '#475569' }}>
                Set how many minutes from now &quot;{reEnableTarget?.title}&quot; should stay open:
              </Text>
              <Text style={styles.label}>Duration (Minutes)</Text>
              <TextInput
                style={styles.input}
                value={reEnableMins}
                onChangeText={setReEnableMins}
                keyboardType="numeric"
                placeholder="60"
              />
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.btnGhost} onPress={() => setReEnableTarget(null)} disabled={saving}>
                  <Text style={styles.btnGhostText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnPrimary} onPress={confirmReEnable} disabled={saving}>
                  <Text style={styles.btnPrimaryText}>{saving ? 'Enabling...' : 'Enable Now'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5, elevation: 1 },
  cardHeader: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a' },
  btnPrimarySmall: { backgroundColor: '#4f46e5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  btnPrimarySmallText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  cardBody: { padding: 16 },
  errorBox: { backgroundColor: '#fef2f2', borderColor: '#fecaca', borderWidth: 1, padding: 12, borderRadius: 8, marginBottom: 16 },
  errorText: { color: '#b91c1c', fontSize: 14 },
  emptyText: { color: '#64748b', fontSize: 14, textAlign: 'center' },
  list: { gap: 12 },
  testItem: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 16, gap: 12 },
  testInfo: {},
  testTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  testMeta: { fontSize: 12, color: '#64748b', marginTop: 4 },
  testActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeSuccess: { backgroundColor: '#dcfce7' },
  badgeInactive: { backgroundColor: '#f1f5f9' },
  badgeText: { fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase' },
  badgeSuccessText: { color: '#166534' },
  badgeInactiveText: { color: '#475569' },
  btnRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btnAction: { backgroundColor: '#f8fafc', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#e2e8f0' },
  btnActionText: { color: '#334155', fontSize: 12, fontWeight: '500' },
  btnActionBlue: { backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#bfdbfe' },
  btnActionBlueText: { color: '#2563eb', fontSize: 12, fontWeight: '500' },
  btnActionRed: { backgroundColor: '#fef2f2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#fecaca' },
  btnActionRedText: { color: '#dc2626', fontSize: 12, fontWeight: '500' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalContent: { width: '100%', maxWidth: 400, backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#0f172a', marginBottom: 16 },
  label: { fontSize: 12, fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase', marginBottom: 6, marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' },
  checkboxActive: { backgroundColor: '#4f46e5', borderColor: '#4f46e5' },
  checkboxTick: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  grid2: { flexDirection: 'row', gap: 12 },
  gridItem: { flex: 1 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 24, justifyContent: 'flex-end' },
  btnPrimary: { backgroundColor: '#4f46e5', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  btnPrimaryText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  btnGhost: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: '#f1f5f9' },
  btnGhostText: { color: '#334155', fontSize: 14, fontWeight: 'bold' },
});
