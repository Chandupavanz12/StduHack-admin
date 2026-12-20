import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch, uploadFormDataWithProgress } from '../api/client.js';
import AdminCRUDPage from '../components/AdminCRUDPage.jsx';
import ReorderModal from '../components/ReorderModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { showAlert, showConfirm } from '../utils/dialogs.js';

const EXAM_SUBJECTS = {
  puc: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  kcet: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  neet: ['Physics', 'Chemistry', 'Botany', 'Zoology'], // Strictly NO Mathematics
  agri: ['General'],
};

export default function AdminPYQsScreen() {
  const { token } = useAuth();
  const [selectedExam, setSelectedExam] = useState('agri'); // 'agri' | 'puc' | 'kcet' | 'neet'
  const [selectedSubject, setSelectedSubject] = useState('General');
  const [pdfUrl, setPdfUrl] = useState('');
  const [solutionUrl, setSolutionUrl] = useState('');
  const [accessType, setAccessType] = useState('paid');
  const [uploadState, setUploadState] = useState({ type: null, progress: 0 });
  const [refreshTick, setRefreshTick] = useState(0);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [reorderItems, setReorderItems] = useState([]);
  const [reorderSaving, setReorderSaving] = useState(false);

  // Rich Edit PYQ Modal state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editYear, setEditYear] = useState('2025');
  const [editSubject, setEditSubject] = useState('');
  const [editCentreName, setEditCentreName] = useState('');
  const [editAccessType, setEditAccessType] = useState('paid');
  const [editPdfUrl, setEditPdfUrl] = useState('');
  const [editSolutionUrl, setEditSolutionUrl] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const openEditModal = (item) => {
    const rawSubj = String(item.rawSubject || item.subject || '').trim();
    const matchedSubj =
      (EXAM_SUBJECTS[selectedExam] || []).find(
        (s) => s.toLowerCase() === rawSubj.toLowerCase()
      ) || rawSubj || (EXAM_SUBJECTS[selectedExam]?.[0] || 'General');

    const resolvedAccess =
      item.is_free === true ||
      String(item.accessType || item.access_type || '').toLowerCase() === 'free'
        ? 'free'
        : 'paid';

    setEditItem(item);
    setEditTitle(item.title || '');
    setEditYear(item.year !== undefined && item.year !== null ? String(item.year) : '2025');
    setEditSubject(matchedSubj);
    setEditCentreName(item.centre_name || item.centreName || '');
    setEditAccessType(resolvedAccess);
    setEditPdfUrl(item.pdf_url || item.pdfUrl || '');
    setEditSolutionUrl(item.solution_url || item.solutionUrl || '');
    setEditModalVisible(true);
  };

  const saveEditPyq = async () => {
    if (!editItem) return;
    if (!editTitle.trim()) {
      Alert.alert('Required', 'Please enter a title');
      return;
    }
    try {
      setEditSaving(true);
      if (selectedExam !== 'agri') {
        await apiFetch(`/api/admin/exam/pyqs/${editItem.id}?exam=${selectedExam}`, {
          token,
          method: 'PUT',
          body: {
            exam: selectedExam,
            title: editTitle.trim(),
            subject: editSubject.toLowerCase().trim(),
            year: Number(editYear || 2025),
            pdf_url: editPdfUrl.trim(),
            is_free: editAccessType === 'free',
          },
        });
      } else {
        await apiFetch(`/api/admin/pyqs/${editItem.id}`, {
          token,
          method: 'PUT',
          body: {
            title: editTitle.trim(),
            subject: editSubject.trim() || 'General',
            year: String(editYear || '2025').trim(),
            centre_name: editCentreName.trim(),
            pdf_url: editPdfUrl.trim(),
            solution_url: editSolutionUrl.trim() || null,
            access_type: editAccessType,
          },
        });
      }
      setEditModalVisible(false);
      setEditItem(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update PYQ');
    } finally {
      setEditSaving(false);
    }
  };

  const handleMoveToModelPaper = () => {
    if (!editItem) return;
    const msg = `Move "${editTitle.trim() || editItem.title}" to PUC Model Question Papers under ${editSubject} (${editYear})?`;
    showConfirm(
      'Move to Model Papers',
      msg,
      async () => {
        try {
          setEditSaving(true);
          await apiFetch(`/api/admin/exam/pyqs/${editItem.id}/move-to-model-paper?exam=${selectedExam}`, {
            token,
            method: 'POST',
            body: {
              exam: selectedExam,
              title: editTitle.trim() || editItem.title,
              subject: editSubject.toLowerCase().trim(),
              year: Number(editYear || 2026),
              pdf_url: editPdfUrl.trim(),
              is_free: editAccessType === 'free',
            },
          });
          setEditModalVisible(false);
          setEditItem(null);
          setRefreshTick((t) => t + 1);
          showAlert('Moved', 'Paper moved to PUC Model Question Papers successfully.');
        } catch (err) {
          showAlert('Error', err?.message || 'Failed to move paper to Model Papers');
        } finally {
          setEditSaving(false);
        }
      },
      'Move'
    );
  };

  const openReorder = async () => {
    try {
      const ep = selectedExam === 'agri' ? '/api/admin/pyqs' : `/api/admin/exam/pyqs?exam=${selectedExam}`;
      const res = await apiFetch(ep, { token });
      setReorderItems(Array.isArray(res?.pyqs) ? res.pyqs : []);
      setReorderOpen(true);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to load PYQs for reordering');
    }
  };

  const saveReorder = async (ordered) => {
    try {
      setReorderSaving(true);
      await apiFetch('/api/admin/reorder', {
        token,
        method: 'POST',
        body: {
          exam: selectedExam,
          type: 'pyqs',
          items: ordered.map((it, idx) => ({ id: it.id, sortOrder: idx + 1 })),
        },
      });
      setReorderOpen(false);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to save order');
    } finally {
      setReorderSaving(false);
    }
  };

  const togglePyqStatus = async (item) => {
    const nextStatus = String(item.status || 'active').toLowerCase() === 'inactive' ? 'active' : 'inactive';
    try {
      if (selectedExam === 'agri') {
        await apiFetch(`/api/admin/pyqs/${item.id}`, {
          token,
          method: 'PUT',
          body: { status: nextStatus },
        });
      } else {
        await apiFetch(`/api/admin/exam/pyqs/${item.id}?exam=${selectedExam}`, {
          token,
          method: 'PUT',
          body: { exam: selectedExam, status: nextStatus },
        });
      }
      setRefreshTick((t) => t + 1);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update PYQ status');
    }
  };

  const handleUpload = async (type) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: Platform.OS !== 'web',
      });

      if (result.canceled || !result.assets || result.assets.length === 0) return;

      const file = result.assets[0];
      setUploadState({ type, progress: 1 });

      const formData = new FormData();
      if (Platform.OS === 'web') {
        const blob = file.file || (await (await fetch(file.uri)).blob());
        formData.append('file', blob, file.name || `pyq_${Date.now()}.pdf`);
      } else {
        formData.append('file', {
          uri: file.uri,
          name: file.name || `pyq_${Date.now()}.pdf`,
          type: file.mimeType || 'application/pdf',
        });
      }

      const endpoint = accessType === 'paid' ? '/api/admin/upload/pyq-pdf' : '/api/admin/upload/pyq-public';
      const res = await uploadFormDataWithProgress(endpoint, {
        token,
        formData,
        onProgress: (pct) => setUploadState({ type, progress: pct }),
      });

      const url = res?.url || res?.ref || '';
      if (type === 'pdf') setPdfUrl(url);
      else setSolutionUrl(url);

      setUploadState({ type, progress: 100 });
      Alert.alert('Success', `${type === 'pdf' ? 'Question' : 'Solution'} PDF uploaded successfully.`);
    } catch (err) {
      console.error(err);
      Alert.alert('Upload Failed', err?.message || `Failed to upload ${type} PDF.`);
    } finally {
      setTimeout(() => setUploadState({ type: null, progress: 0 }), 1000);
    }
  };

  const isAgri = selectedExam === 'agri';

  const fields = isAgri
    ? [
      { name: 'centre_name', label: 'Exam Centre (Agri Only)', type: 'text', placeholder: 'Enter centre name' },
      { name: 'year', label: 'Year', type: 'text', placeholder: 'e.g. 2025' },
      { name: 'title', label: 'Title', type: 'text' },
      { name: 'subject', label: 'Subject', type: 'text' },
    ]
    : [
      { name: 'title', label: 'Title', type: 'text', placeholder: 'e.g. KCET 2024 Physics Paper' },
      { name: 'year', label: 'Year', type: 'text', placeholder: 'e.g. 2024' },
    ];

  const subjectsForExam = EXAM_SUBJECTS[selectedExam] || ['General'];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>

        {/* Upload Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Upload Previous Year Papers</Text>
          </View>
          <View style={styles.cardBody}>

            {/* Target Exam */}
            <Text style={styles.label}>1. Target Exam</Text>
            <View style={styles.examRow}>
              {['agri', 'puc', 'kcet', 'neet'].map((ex) => (
                <TouchableOpacity
                  key={ex}
                  style={[styles.examBtn, selectedExam === ex && styles.examBtnActive]}
                  onPress={() => {
                    setSelectedExam(ex);
                    setSelectedSubject(EXAM_SUBJECTS[ex]?.[0] || 'General');
                  }}
                >
                  <Text style={[styles.examBtnText, selectedExam === ex && styles.examBtnTextActive]}>
                    {ex === 'agri' ? 'Agri Practical' : ex.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Subject Selector (For PUC, KCET, NEET) */}
            {!isAgri && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.label}>2. Subject (No Centre Selection needed)</Text>
                <View style={styles.subRow}>
                  {subjectsForExam.map((sub) => (
                    <TouchableOpacity
                      key={sub}
                      style={[styles.subBtn, selectedSubject === sub && styles.subBtnActive]}
                      onPress={() => setSelectedSubject(sub)}
                    >
                      <Text style={[styles.subBtnText, selectedSubject === sub && styles.subBtnTextActive]}>
                        {sub}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            <View style={[styles.formGroup, { marginTop: 12 }]}>
              <Text style={styles.label}>3. Access Type</Text>
              <View style={styles.accessBtns}>
                <TouchableOpacity
                  style={[styles.accessBtn, accessType === 'free' && styles.accessBtnActive]}
                  onPress={() => { setAccessType('free'); setPdfUrl(''); setSolutionUrl(''); }}
                >
                  <Text style={[styles.accessBtnText, accessType === 'free' && styles.accessBtnTextActive]}>Free (Public)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.accessBtn, accessType === 'paid' && styles.accessBtnActive]}
                  onPress={() => { setAccessType('paid'); setPdfUrl(''); setSolutionUrl(''); }}
                >
                  <Text style={[styles.accessBtnText, accessType === 'paid' && styles.accessBtnTextActive]}>Paid (Private)</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Question PDF File</Text>
              <TouchableOpacity
                style={[styles.btnUpload, uploadState.type === 'pdf' && styles.opacity60]}
                onPress={() => handleUpload('pdf')}
                disabled={uploadState.type === 'pdf'}
              >
                <Text style={styles.btnUploadText}>{uploadState.type === 'pdf' ? 'Uploading...' : 'Select Question PDF'}</Text>
              </TouchableOpacity>
            </View>

            {!!pdfUrl && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>Uploaded PDF Reference:</Text>
                <TextInput style={styles.input} value={pdfUrl} editable={false} />
              </View>
            )}
            <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={openReorder}
                style={{ backgroundColor: '#eef2ff', borderWidth: 1, borderColor: '#c7d2fe', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 }}
              >
                <Text style={{ color: '#4338ca', fontWeight: '800', fontSize: 12.5 }}>↕️ Reorder PYQs ({selectedExam.toUpperCase()})</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <AdminCRUDPage
          key={`${selectedExam}-${refreshTick}`}
          title={`PYQs (${selectedExam.toUpperCase()})`}
          apiEndpoint="pyqs"
          endpointPath={isAgri ? 'pyqs' : `exam/pyqs?exam=${selectedExam}`}
          deleteEndpointPath={isAgri ? 'pyqs' : `exam/pyqs?exam=${selectedExam}`}
          fields={fields}
          renderItemActions={(item) => {
            const isInactive = String(item.status || 'active').toLowerCase() === 'inactive';
            const isFree =
              item.is_free === true ||
              item.isFree === true ||
              String(item.accessType || item.access_type || '').toLowerCase() === 'free';
            return (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <View
                  style={{
                    backgroundColor: isFree ? '#dcfce7' : '#fef3c7',
                    borderWidth: 1,
                    borderColor: isFree ? '#86efac' : '#fde68a',
                    paddingHorizontal: 8,
                    paddingVertical: 5,
                    borderRadius: 8,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: isFree ? '#15803d' : '#b45309' }}>
                    {isFree ? '🆓 FREE' : '🔒 PAID'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => togglePyqStatus(item)}
                  style={{
                    backgroundColor: isInactive ? '#fef2f2' : '#ecfdf5',
                    borderWidth: 1,
                    borderColor: isInactive ? '#fecaca' : '#a7f3d0',
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 8,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: isInactive ? '#b91c1c' : '#059669' }}>
                    {isInactive ? 'Inactive (Activate)' : 'Active (Deactivate)'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          }}
          initialForm={{
            centre_name: isAgri ? 'General' : '',
            year: '2025',
            title: '',
            subject: selectedSubject || 'General',
            status: 'active',
          }}
          listTransform={(p) => ({
            ...p,
            rawSubject: p.subject || '',
            accessType: p.accessType || p.access_type || (p.is_free === true ? 'free' : 'paid'),
          })}
          onEditModal={openEditModal}
          customCreateHandler={async (data) => {
            if (!isAgri) {
              // Store into PostgreSQL DB 1 (PUC) or DB 2 (KCET/NEET) without centre selection
              return await apiFetch('/api/admin/exam/pyqs', {
                token,
                method: 'POST',
                body: {
                  exam: selectedExam,
                  subject: selectedSubject.toLowerCase(),
                  year: Number(data.year || 2025),
                  title: data.title || `${selectedExam.toUpperCase()} ${selectedSubject} ${data.year || 2025}`,
                  pdf_url: pdfUrl || data.pdf_url,
                  is_free: accessType === 'free',
                },
              });
            } else {
              // Agri Practical: MongoDB Atlas with centre selection
              const payload = {
                centre_name: data.centre_name,
                year: Number(data.year),
                title: data.title,
                subject: data.subject || selectedSubject,
                pdf_url: pdfUrl || data.pdf_url,
                solution_url: solutionUrl || data.solution_url || null,
                access_type: accessType || 'paid',
                status: data.status || 'active',
              };
              return await apiFetch('/api/admin/pyqs', { token, method: 'POST', body: payload });
            }
          }}
        />

        <ReorderModal
          visible={reorderOpen}
          title={`Reorder PYQs (${selectedExam.toUpperCase()})`}
          items={reorderItems}
          saving={reorderSaving}
          onClose={() => setReorderOpen(false)}
          onSave={saveReorder}
        />

        {/* Edit PYQ Modal */}
        <Modal
          visible={editModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setEditModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Edit PYQ ({selectedExam.toUpperCase()})</Text>
                <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
                <View>
                  <Text style={styles.label}>Title</Text>
                  <TextInput
                    style={styles.input}
                    value={editTitle}
                    onChangeText={setEditTitle}
                    placeholder="PYQ title"
                    placeholderTextColor="#94a3b8"
                  />
                </View>

                <View>
                  <Text style={styles.label}>Year</Text>
                  <TextInput
                    style={styles.input}
                    value={editYear}
                    onChangeText={setEditYear}
                    placeholder="e.g. 2025"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                  />
                </View>

                <View>
                  <Text style={styles.label}>Subject</Text>
                  {selectedExam !== 'agri' ? (
                    <View style={styles.subRow}>
                      {subjectsForExam.map((sub) => {
                        const active = editSubject.toLowerCase() === sub.toLowerCase();
                        return (
                          <TouchableOpacity
                            key={sub}
                            style={[styles.subBtn, active && styles.subBtnActive]}
                            onPress={() => setEditSubject(sub)}
                          >
                            <Text style={[styles.subBtnText, active && styles.subBtnTextActive]}>{sub}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : (
                    <TextInput
                      style={styles.input}
                      value={editSubject}
                      onChangeText={setEditSubject}
                      placeholder="Subject"
                      placeholderTextColor="#94a3b8"
                    />
                  )}
                </View>

                {selectedExam === 'agri' && (
                  <View>
                    <Text style={styles.label}>Exam Centre (Agri Only)</Text>
                    <TextInput
                      style={styles.input}
                      value={editCentreName}
                      onChangeText={setEditCentreName}
                      placeholder="Centre name"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>
                )}

                <View>
                  <Text style={styles.label}>Access Type</Text>
                  <View style={styles.accessBtns}>
                    <TouchableOpacity
                      style={[styles.accessBtn, editAccessType === 'free' && styles.accessBtnActive]}
                      onPress={() => setEditAccessType('free')}
                    >
                      <Text style={[styles.accessBtnText, editAccessType === 'free' && styles.accessBtnTextActive]}>
                        Free (Public)
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.accessBtn, editAccessType === 'paid' && styles.accessBtnActive]}
                      onPress={() => setEditAccessType('paid')}
                    >
                      <Text style={[styles.accessBtnText, editAccessType === 'paid' && styles.accessBtnTextActive]}>
                        Paid (Private)
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View>
                  <Text style={styles.label}>Question PDF URL</Text>
                  <TextInput
                    style={styles.input}
                    value={editPdfUrl}
                    onChangeText={setEditPdfUrl}
                    placeholder="PDF URL"
                    placeholderTextColor="#94a3b8"
                  />
                </View>

                {selectedExam === 'agri' && (
                  <View>
                    <Text style={styles.label}>Solution PDF URL (Optional)</Text>
                    <TextInput
                      style={styles.input}
                      value={editSolutionUrl}
                      onChangeText={setEditSolutionUrl}
                      placeholder="Solution PDF URL"
                      placeholderTextColor="#94a3b8"
                    />
                  </View>
                )}
              </ScrollView>

              {selectedExam === 'puc' && (
                <View style={{ paddingHorizontal: 14, paddingBottom: 10, backgroundColor: '#f8fafc' }}>
                  <TouchableOpacity
                    style={{
                      backgroundColor: '#eef2ff',
                      borderWidth: 1,
                      borderColor: '#818cf8',
                      paddingVertical: 11,
                      borderRadius: 10,
                      alignItems: 'center',
                    }}
                    onPress={handleMoveToModelPaper}
                    disabled={editSaving}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#4338ca' }}>
                      📘 Move to Model Papers ({editSubject} • {editYear})
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={() => setEditModalVisible(false)}
                  disabled={editSaving}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalSaveBtn}
                  onPress={saveEditPyq}
                  disabled={editSaving}
                >
                  <Text style={styles.modalSaveText}>{editSaving ? 'Saving...' : 'Save Changes'}</Text>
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
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', backgroundColor: '#0f172a', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  cardTitle: { fontSize: 16, fontWeight: '900', color: '#ffffff' },
  cardBody: { padding: 16 },
  label: { fontSize: 12, fontWeight: '800', color: '#334155', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },

  examRow: { flexDirection: 'row', gap: 8 },
  examBtn: { flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  examBtnActive: { backgroundColor: '#059669', borderColor: '#059669' },
  examBtnText: { fontSize: 12, fontWeight: '800', color: '#475569' },
  examBtnTextActive: { color: '#ffffff' },

  subRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  subBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  subBtnActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  subBtnText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  subBtnTextActive: { color: '#ffffff' },

  formGroup: { marginBottom: 12 },
  accessBtns: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  accessBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  accessBtnActive: { backgroundColor: '#eff6ff', borderColor: '#3b82f6' },
  accessBtnText: { fontSize: 14, color: '#475569', fontWeight: '500' },
  accessBtnTextActive: { color: '#2563eb', fontWeight: 'bold' },
  btnUpload: { backgroundColor: '#e2e8f0', paddingVertical: 12, borderRadius: 8, alignItems: 'center', borderStyle: 'dashed', borderWidth: 1, borderColor: '#94a3b8' },
  btnUploadText: { color: '#475569', fontWeight: '600' },
  opacity60: { opacity: 0.6 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#f8fafc' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    maxHeight: '88%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#0f172a',
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#ffffff' },
  modalCloseText: { fontSize: 18, fontWeight: '800', color: '#cbd5e1', paddingHorizontal: 4 },
  modalBody: { padding: 16 },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  modalCancelText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: '#059669',
  },
  modalSaveText: { fontSize: 14, fontWeight: '800', color: '#ffffff' },
});
