import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch } from '../api/client.js';
import ReorderModal from '../components/ReorderModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

function format12hParts(d) {
  if (!d) return { text: '', ampm: 'AM' };
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return { text: '', ampm: 'AM' };
  const pad = (n) => String(n).padStart(2, '0');
  const h24 = dt.getHours();
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return {
    text: `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(h12)}:${pad(dt.getMinutes())}`,
    ampm,
  };
}

function format12hDisplay(d) {
  const parts = format12hParts(d);
  return parts.text ? `${parts.text} ${parts.ampm}` : '';
}

function parse12hParts(str, defaultAmPm = 'AM') {
  const clean = String(str || '').trim().replace('T', ' ');
  const m = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})(?:\s*(AM|PM))?$/i);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const h12 = Number(m[4]);
  const min = Number(m[5]);
  const ampm = (m[6] || defaultAmPm || 'AM').toUpperCase();
  if (h12 < 1 || h12 > 12 || min < 0 || min > 59) return null;
  let h24 = h12 % 12;
  if (ampm === 'PM') h24 += 12;
  const dt = new Date(year, month, day, h24, min, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

export default function AdminTestsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [tests, setTests] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [examFilter, setExamFilter] = useState('all');
  const [reorderOpen, setReorderOpen] = useState(false);
  const [reorderSaving, setReorderSaving] = useState(false);

  const [editingTest, setEditingTest] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    isActive: true,
    questionCount: 0,
    perQuestionSeconds: 60,
    marksCorrect: 1,
    testMode: 'practice',
    startTimeStr: '',
    startAmPm: 'AM',
    endTimeStr: '',
    endAmPm: 'AM',
  });
  const [reEnableTarget, setReEnableTarget] = useState(null);
  const [reEnableStartStr, setReEnableStartStr] = useState('');
  const [reEnableStartAmPm, setReEnableStartAmPm] = useState('AM');
  const [reEnableEndStr, setReEnableEndStr] = useState('');
  const [reEnableEndAmPm, setReEnableEndAmPm] = useState('AM');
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

  const openReEnableModal = (t) => {
    const now = new Date();
    const s = format12hParts(now);
    const e = format12hParts(new Date(now.getTime() + 60 * 60 * 1000));
    setReEnableTarget(t);
    setReEnableStartStr(s.text);
    setReEnableStartAmPm(s.ampm);
    setReEnableEndStr(e.text);
    setReEnableEndAmPm(e.ampm);
  };

  const toggleTestActive = async (t) => {
    if (!t.isActive && t.testMode === 'live_proctored') {
      openReEnableModal(t);
      return;
    }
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
    const s = format12hParts(t.startTime || new Date());
    const e = format12hParts(t.endTime || new Date(Date.now() + 60 * 60 * 1000));
    setEditingTest(t);
    setEditForm({
      title: t.title,
      isActive: t.isActive,
      questionCount: t.questionCount,
      perQuestionSeconds: t.perQuestionSeconds,
      marksCorrect: t.marksCorrect,
      testMode: t.testMode || 'practice',
      startTimeStr: s.text,
      startAmPm: s.ampm,
      endTimeStr: e.text,
      endAmPm: e.ampm,
    });
  };

  const saveEdit = async () => {
    if (!editingTest) return;
    setSaving(true);
    try {
      const targetId = editingTest.uniqueId || (editingTest.exam && editingTest.exam !== 'agri' ? `${editingTest.exam}_${editingTest.id}` : editingTest.id);
      const parsedStart = editForm.testMode === 'live_proctored' ? parse12hParts(editForm.startTimeStr, editForm.startAmPm) : null;
      const parsedEnd = editForm.testMode === 'live_proctored' ? parse12hParts(editForm.endTimeStr, editForm.endAmPm) : null;
      if (editForm.testMode === 'live_proctored' && (!parsedStart || !parsedEnd || parsedEnd.getTime() <= parsedStart.getTime())) {
        Alert.alert('Invalid Schedule', 'Please enter valid Start Time and End Time in 12-hour format (YYYY-MM-DD hh:mm AM/PM) with End Time after Start Time.');
        setSaving(false);
        return;
      }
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
    const parsedStart = parse12hParts(reEnableStartStr, reEnableStartAmPm);
    const parsedEnd = parse12hParts(reEnableEndStr, reEnableEndAmPm);
    if (!parsedStart || !parsedEnd || parsedEnd.getTime() <= parsedStart.getTime()) {
      Alert.alert('Invalid Schedule', 'Please enter valid Start Time and End Time (YYYY-MM-DD hh:mm AM/PM) with End Time after Start Time.');
      return;
    }
    setSaving(true);
    try {
      const targetId = reEnableTarget.uniqueId || (reEnableTarget.exam && reEnableTarget.exam !== 'agri' ? `${reEnableTarget.exam}_${reEnableTarget.id}` : reEnableTarget.id);
      await apiFetch(`/api/admin/tests/${targetId}`, {
        token,
        method: 'PUT',
        body: {
          isActive: true,
          startTime: parsedStart.toISOString(),
          endTime: parsedEnd.toISOString(),
        },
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
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TouchableOpacity
                style={{ backgroundColor: '#eef2ff', borderWidth: 1, borderColor: '#c7d2fe', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
                onPress={() => {
                  if (examFilter === 'all') setExamFilter('agri');
                  setReorderOpen(true);
                }}
              >
                <Text style={{ color: '#4338ca', fontSize: 12, fontWeight: '800' }}>↕️ Reorder</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnPrimarySmall} onPress={() => router.push('/admin/test-builder')}>
                <Text style={styles.btnPrimarySmallText}>Add Test (Builder)</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingTop: 12, flexWrap: 'wrap' }}>
            {['all', 'agri', 'puc', 'kcet', 'neet'].map((ex) => (
              <TouchableOpacity
                key={ex}
                onPress={() => setExamFilter(ex)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: examFilter === ex ? '#0f172a' : '#f1f5f9',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: examFilter === ex ? '#fff' : '#475569' }}>
                  {ex === 'all' ? 'All Exams' : ex.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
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
                {tests
                  .filter((t) => examFilter === 'all' || String(t.exam || 'agri').toLowerCase() === examFilter)
                  .map((t) => {
                  const isEnded = t.testMode === 'live_proctored' && t.endTime && Date.now() > new Date(t.endTime).getTime();
                  return (
                    <View key={t.uniqueId || `${t.exam || 'agri'}_${t.id}`} style={styles.testItem}>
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
                          {isEnded && (
                            <View style={{ backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1, borderColor: '#f59e0b' }}>
                              <Text style={{ fontSize: 10.5, fontWeight: '900', color: '#b45309' }}>⏰ ENDED</Text>
                            </View>
                          )}
                          {(() => {
                            const isFree = t.isFree === true || t.is_free === true;
                            return (
                              <View
                                style={{
                                  backgroundColor: isFree ? '#dcfce7' : '#fef3c7',
                                  paddingHorizontal: 8,
                                  paddingVertical: 3,
                                  borderRadius: 8,
                                  borderWidth: 1,
                                  borderColor: isFree ? '#86efac' : '#fde68a',
                                }}
                              >
                                <Text style={{ fontSize: 10.5, fontWeight: '900', color: isFree ? '#15803d' : '#b45309' }}>
                                  {isFree ? '🆓 FREE' : '🔒 PAID'}
                                </Text>
                              </View>
                            );
                          })()}
                        </View>
                        <Text style={styles.testTitle}>{t.displayTitle || t.title}</Text>
                        <Text style={styles.testMeta}>Questions: {t.questionCount} • {t.perQuestionSeconds}s • +{t.marksCorrect}</Text>
                        {t.testMode === 'live_proctored' && (t.startTime || t.endTime) && (
                          <Text style={{ fontSize: 11, color: isEnded ? '#b45309' : '#991b1b', fontWeight: '600', marginTop: 3 }}>
                            Window: {format12hDisplay(t.startTime)} → {format12hDisplay(t.endTime)}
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
                              onPress={() => openReEnableModal(t)}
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
                  );
                })}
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
                  <Text style={styles.label}>Start Time (12-Hr: YYYY-MM-DD hh:mm)</Text>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={editForm.startTimeStr}
                      onChangeText={(v) => setEditForm({ ...editForm, startTimeStr: v })}
                      placeholder="2026-12-01 06:00"
                    />
                    {['AM', 'PM'].map((p) => (
                      <TouchableOpacity
                        key={`edit-s-${p}`}
                        onPress={() => setEditForm({ ...editForm, startAmPm: p })}
                        style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: editForm.startAmPm === p ? '#0f172a' : '#e2e8f0' }}
                      >
                        <Text style={{ color: editForm.startAmPm === p ? '#fff' : '#334155', fontWeight: '800', fontSize: 12 }}>{p}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={styles.label}>End Time (12-Hr: YYYY-MM-DD hh:mm)</Text>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={editForm.endTimeStr}
                      onChangeText={(v) => setEditForm({ ...editForm, endTimeStr: v })}
                      placeholder="2026-12-01 07:00"
                    />
                    {['AM', 'PM'].map((p) => (
                      <TouchableOpacity
                        key={`edit-e-${p}`}
                        onPress={() => setEditForm({ ...editForm, endAmPm: p })}
                        style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: editForm.endAmPm === p ? '#0f172a' : '#e2e8f0' }}
                      >
                        <Text style={{ color: editForm.endAmPm === p ? '#fff' : '#334155', fontWeight: '800', fontSize: 12 }}>{p}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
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
              <Text style={styles.modalTitle}>Enable / Re-enable Live Test</Text>
              <Text style={{ fontSize: 12.5, color: '#475569' }}>
                Set the Start Time &amp; End Time (12-hour format) for &quot;{reEnableTarget?.title}&quot;:
              </Text>
              <Text style={styles.label}>Start Time (YYYY-MM-DD hh:mm)</Text>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={reEnableStartStr}
                  onChangeText={setReEnableStartStr}
                  placeholder="2026-12-01 06:00"
                  placeholderTextColor="#94a3b8"
                />
                {['AM', 'PM'].map((p) => (
                  <TouchableOpacity
                    key={`re-s-${p}`}
                    onPress={() => setReEnableStartAmPm(p)}
                    style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: reEnableStartAmPm === p ? '#0f172a' : '#e2e8f0' }}
                  >
                    <Text style={{ color: reEnableStartAmPm === p ? '#fff' : '#334155', fontWeight: '800', fontSize: 12 }}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>End Time (YYYY-MM-DD hh:mm)</Text>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={reEnableEndStr}
                  onChangeText={setReEnableEndStr}
                  placeholder="2026-12-01 07:00"
                  placeholderTextColor="#94a3b8"
                />
                {['AM', 'PM'].map((p) => (
                  <TouchableOpacity
                    key={`re-e-${p}`}
                    onPress={() => setReEnableEndAmPm(p)}
                    style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: reEnableEndAmPm === p ? '#0f172a' : '#e2e8f0' }}
                  >
                    <Text style={{ color: reEnableEndAmPm === p ? '#fff' : '#334155', fontWeight: '800', fontSize: 12 }}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <TouchableOpacity
                  onPress={() => {
                    const now = new Date();
                    const s = format12hParts(now);
                    const e = format12hParts(new Date(now.getTime() + 60 * 60 * 1000));
                    setReEnableStartStr(s.text);
                    setReEnableStartAmPm(s.ampm);
                    setReEnableEndStr(e.text);
                    setReEnableEndAmPm(e.ampm);
                  }}
                  style={{ backgroundColor: '#0f172a', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                >
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>Now → +1 Hr</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    const now = new Date();
                    const s = format12hParts(new Date(now.getTime() + 5 * 60000));
                    const e = format12hParts(new Date(now.getTime() + 65 * 60000));
                    setReEnableStartStr(s.text);
                    setReEnableStartAmPm(s.ampm);
                    setReEnableEndStr(e.text);
                    setReEnableEndAmPm(e.ampm);
                  }}
                  style={{ backgroundColor: '#2563eb', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                >
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>+5 Min → +1 Hr</Text>
                </TouchableOpacity>
              </View>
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

        <ReorderModal
          visible={reorderOpen}
          title={`Reorder Tests (${(examFilter === 'all' ? 'agri' : examFilter).toUpperCase()})`}
          items={tests.filter((t) => String(t.exam || 'agri').toLowerCase() === (examFilter === 'all' ? 'agri' : examFilter))}
          saving={reorderSaving}
          onClose={() => setReorderOpen(false)}
          onSave={async (ordered) => {
            const targetExam = examFilter === 'all' ? 'agri' : examFilter;
            try {
              setReorderSaving(true);
              await apiFetch('/api/admin/reorder', {
                token,
                method: 'POST',
                body: {
                  exam: targetExam,
                  type: 'tests',
                  items: ordered.map((it, idx) => ({ id: it.id, sortOrder: idx + 1 })),
                },
              });
              setReorderOpen(false);
              load();
            } catch (err) {
              Alert.alert('Error', err?.message || 'Failed to save order');
            } finally {
              setReorderSaving(false);
            }
          }}
        />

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
