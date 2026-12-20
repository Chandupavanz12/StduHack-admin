import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch, uploadFormDataWithProgress } from '../api/client.js';
import AdminCRUDPage from '../components/AdminCRUDPage.jsx';
import ReorderModal from '../components/ReorderModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

const PUC_SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];

function showAlert(title, msg) {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
    window.alert(`${title}\n\n${msg}`);
  } else {
    Alert.alert(title, msg);
  }
}

export default function AdminModelPapersScreen() {
  const { token } = useAuth();
  const [selectedSubject, setSelectedSubject] = useState('Physics');
  const [pdfUrl, setPdfUrl] = useState('');
  const [accessType, setAccessType] = useState('free');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [reorderItems, setReorderItems] = useState([]);
  const [reorderSaving, setReorderSaving] = useState(false);

  const openReorder = async () => {
    try {
      const res = await apiFetch('/api/admin/exam/model-papers?exam=puc', { token });
      setReorderItems(Array.isArray(res?.modelPapers) ? res.modelPapers : []);
      setReorderOpen(true);
    } catch (err) {
      showAlert('Error', err?.message || 'Failed to load model papers for reordering');
    }
  };

  const saveReorder = async (ordered) => {
    try {
      setReorderSaving(true);
      await apiFetch('/api/admin/reorder', {
        token,
        method: 'POST',
        body: {
          exam: 'puc',
          type: 'model_papers',
          items: ordered.map((it, idx) => ({ id: it.id, sortOrder: idx + 1 })),
        },
      });
      setReorderOpen(false);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      showAlert('Error', err?.message || 'Failed to save order');
    } finally {
      setReorderSaving(false);
    }
  };

  // Edit modal state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editYear, setEditYear] = useState('2026');
  const [editSubject, setEditSubject] = useState('Physics');
  const [editAccessType, setEditAccessType] = useState('free');
  const [editPdfUrl, setEditPdfUrl] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const openEditModal = (item) => {
    const rawSubj = String(item.rawSubject || item.subject || '').trim();
    const matchedSubj = PUC_SUBJECTS.find((s) => s.toLowerCase() === rawSubj.toLowerCase()) || 'Physics';
    const isFree =
      item.is_free === true ||
      item.isFree === true ||
      String(item.accessType || item.access_type || '').toLowerCase() === 'free';

    setEditItem(item);
    setEditTitle(item.title || '');
    setEditYear(item.year !== undefined && item.year !== null ? String(item.year) : '2026');
    setEditSubject(matchedSubj);
    setEditAccessType(isFree ? 'free' : 'paid');
    setEditPdfUrl(item.pdf_url || item.pdfUrl || '');
    setEditModalVisible(true);
  };

  const saveEditModelPaper = async () => {
    if (!editItem) return;
    if (!editTitle.trim()) return showAlert('Required', 'Please enter a title.');
    try {
      setEditSaving(true);
      await apiFetch(`/api/admin/exam/model-papers/${editItem.id}?exam=puc`, {
        token,
        method: 'PUT',
        body: {
          exam: 'puc',
          title: editTitle.trim(),
          subject: editSubject.toLowerCase().trim(),
          year: Number(editYear || 2026),
          pdf_url: editPdfUrl.trim(),
          is_free: editAccessType === 'free',
        },
      });
      setEditModalVisible(false);
      setEditItem(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      showAlert('Error', err?.message || 'Failed to update model paper');
    } finally {
      setEditSaving(false);
    }
  };

  const toggleStatus = async (item) => {
    const nextStatus = String(item.status || 'active').toLowerCase() === 'inactive' ? 'active' : 'inactive';
    try {
      await apiFetch(`/api/admin/exam/model-papers/${item.id}?exam=puc`, {
        token,
        method: 'PUT',
        body: { exam: 'puc', status: nextStatus },
      });
      setRefreshTick((t) => t + 1);
    } catch (err) {
      showAlert('Error', err?.message || 'Failed to update status');
    }
  };

  const handleUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: Platform.OS !== 'web',
      });
      if (result.canceled || !result.assets || result.assets.length === 0) return;

      const file = result.assets[0];
      setIsUploading(true);
      setUploadProgress(1);

      const formData = new FormData();
      if (Platform.OS === 'web') {
        const blob = file.file || (await (await fetch(file.uri)).blob());
        formData.append('file', blob, file.name || `model_paper_${Date.now()}.pdf`);
      } else {
        formData.append('file', {
          uri: file.uri,
          name: file.name || `model_paper_${Date.now()}.pdf`,
          type: file.mimeType || 'application/pdf',
        });
      }

      const endpoint = accessType === 'paid' ? '/api/admin/upload/pyq-pdf' : '/api/admin/upload/pyq-public';
      const res = await uploadFormDataWithProgress(endpoint, {
        token,
        formData,
        onProgress: (pct) => setUploadProgress(pct),
      });

      const uploadedUrl = res?.url || res?.pdfUrl || res?.pdf_url || '';
      if (!uploadedUrl) throw new Error('Server did not return a file URL');
      setPdfUrl(uploadedUrl);
      setUploadProgress(100);
      showAlert('Uploaded', 'Model question paper PDF uploaded successfully (supports up to 2GB).');
    } catch (err) {
      showAlert('Upload Failed', err?.message || 'Failed to upload PDF file');
    } finally {
      setIsUploading(false);
    }
  };

  const fields = [
    { name: 'title', label: 'Title', type: 'text', placeholder: 'e.g. 2nd PUC Model Paper 1' },
    { name: 'year', label: 'Year', type: 'text', placeholder: 'e.g. 2026' },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Upload PUC Model Question Paper (Up to 2GB PDF)</Text>
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.label}>1. Subject (PUC)</Text>
            <View style={styles.subRow}>
              {PUC_SUBJECTS.map((sub) => (
                <TouchableOpacity
                  key={sub}
                  style={[styles.subBtn, selectedSubject === sub && styles.subBtnActive]}
                  onPress={() => setSelectedSubject(sub)}
                >
                  <Text style={[styles.subBtnText, selectedSubject === sub && styles.subBtnTextActive]}>{sub}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.label, { marginTop: 14 }]}>2. Access Type</Text>
            <View style={styles.accessBtns}>
              <TouchableOpacity
                style={[styles.accessBtn, accessType === 'free' && styles.accessBtnActive]}
                onPress={() => { setAccessType('free'); setPdfUrl(''); }}
              >
                <Text style={[styles.accessBtnText, accessType === 'free' && styles.accessBtnTextActive]}>Free (Public)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.accessBtn, accessType === 'paid' && styles.accessBtnActive]}
                onPress={() => { setAccessType('paid'); setPdfUrl(''); }}
              >
                <Text style={[styles.accessBtnText, accessType === 'paid' && styles.accessBtnTextActive]}>Paid (Private)</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.btnUpload} onPress={handleUpload} disabled={isUploading}>
              <Text style={styles.btnUploadText}>
                {isUploading ? `Uploading... ${uploadProgress}%` : 'Select Model Paper PDF (Supports >1GB)'}
              </Text>
            </TouchableOpacity>

            {isUploading && (
              <View style={styles.progressContainer}>
                <Text style={styles.progressText}>Uploading: {uploadProgress}%</Text>
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, { width: `${uploadProgress}%` }]} />
                </View>
              </View>
            )}

            <View style={{ marginTop: 14 }}>
              <Text style={styles.label}>PDF URL / Uploaded Reference:</Text>
              <TextInput
                style={styles.input}
                value={pdfUrl}
                onChangeText={setPdfUrl}
                placeholder="Upload PDF above or paste PDF URL"
                placeholderTextColor="#94a3b8"
              />
            </View>

            <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={openReorder}
                style={{ backgroundColor: '#eef2ff', borderWidth: 1, borderColor: '#c7d2fe', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 }}
              >
                <Text style={{ color: '#4338ca', fontWeight: '800', fontSize: 12.5 }}>↕️ Reorder Model Papers (PUC)</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <AdminCRUDPage
          key={`puc-model-papers-${refreshTick}`}
          title="PUC Model Question Papers"
          apiEndpoint="modelPapers"
          responseKey="modelPapers"
          endpointPath="exam/model-papers?exam=puc"
          deleteEndpointPath="exam/model-papers?exam=puc"
          fields={fields}
          initialForm={{
            title: '',
            year: '2026',
            subject: selectedSubject,
            status: 'active',
          }}
          listTransform={(p) => ({
            ...p,
            rawSubject: p.subject || '',
            subject: `${String(p.subject || '').toUpperCase()} • ${p.year || ''}`,
            accessType: p.accessType || p.access_type || (p.is_free === true ? 'free' : 'paid'),
          })}
          onEditModal={openEditModal}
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
                  onPress={() => toggleStatus(item)}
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
          customCreateHandler={async (data) => {
            if (!data.title?.trim()) throw new Error('Title is required');
            const finalUrl = pdfUrl || data.pdf_url;
            if (!finalUrl) throw new Error('Please upload a PDF file or enter a PDF URL');
            const res = await apiFetch('/api/admin/exam/model-papers', {
              token,
              method: 'POST',
              body: {
                exam: 'puc',
                subject: selectedSubject.toLowerCase(),
                year: Number(data.year || 2026),
                title: data.title.trim(),
                pdf_url: finalUrl,
                is_free: accessType === 'free',
              },
            });
            setPdfUrl('');
            setUploadProgress(0);
            return res;
          }}
        />

        <ReorderModal
          visible={reorderOpen}
          title="Reorder Model Papers (PUC)"
          items={reorderItems}
          saving={reorderSaving}
          onClose={() => setReorderOpen(false)}
          onSave={saveReorder}
        />

        {/* Edit Model Paper Modal */}
        <Modal
          visible={editModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setEditModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Edit Model Question Paper</Text>
                <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.modalBody} contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
                <View>
                  <Text style={styles.label}>Title</Text>
                  <TextInput style={styles.input} value={editTitle} onChangeText={setEditTitle} placeholder="Title" placeholderTextColor="#94a3b8" />
                </View>
                <View>
                  <Text style={styles.label}>Year</Text>
                  <TextInput style={styles.input} value={editYear} onChangeText={setEditYear} placeholder="2026" keyboardType="numeric" placeholderTextColor="#94a3b8" />
                </View>
                <View>
                  <Text style={styles.label}>Subject</Text>
                  <View style={styles.subRow}>
                    {PUC_SUBJECTS.map((sub) => (
                      <TouchableOpacity
                        key={sub}
                        style={[styles.subBtn, editSubject === sub && styles.subBtnActive]}
                        onPress={() => setEditSubject(sub)}
                      >
                        <Text style={[styles.subBtnText, editSubject === sub && styles.subBtnTextActive]}>{sub}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View>
                  <Text style={styles.label}>Access Type</Text>
                  <View style={styles.accessBtns}>
                    <TouchableOpacity
                      style={[styles.accessBtn, editAccessType === 'free' && styles.accessBtnActive]}
                      onPress={() => setEditAccessType('free')}
                    >
                      <Text style={[styles.accessBtnText, editAccessType === 'free' && styles.accessBtnTextActive]}>Free (Public)</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.accessBtn, editAccessType === 'paid' && styles.accessBtnActive]}
                      onPress={() => setEditAccessType('paid')}
                    >
                      <Text style={[styles.accessBtnText, editAccessType === 'paid' && styles.accessBtnTextActive]}>Paid (Private)</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View>
                  <Text style={styles.label}>PDF URL</Text>
                  <TextInput style={styles.input} value={editPdfUrl} onChangeText={setEditPdfUrl} placeholder="PDF URL" placeholderTextColor="#94a3b8" />
                </View>
              </ScrollView>
              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setEditModalVisible(false)} disabled={editSaving}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalSaveBtn} onPress={saveEditModelPaper} disabled={editSaving}>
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
    overflow: 'hidden',
  },
  cardHeader: { padding: 16, backgroundColor: '#0f172a' },
  cardTitle: { fontSize: 15.5, fontWeight: '900', color: '#ffffff' },
  cardBody: { padding: 16 },
  label: { fontSize: 12, fontWeight: '800', color: '#334155', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  subRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  subBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  subBtnActive: { backgroundColor: '#4f46e5', borderColor: '#4f46e5' },
  subBtnText: { fontSize: 12.5, fontWeight: '800', color: '#475569' },
  subBtnTextActive: { color: '#ffffff' },
  accessBtns: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  accessBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  accessBtnActive: { backgroundColor: '#eff6ff', borderColor: '#3b82f6' },
  accessBtnText: { fontSize: 14, color: '#475569', fontWeight: '500' },
  accessBtnTextActive: { color: '#2563eb', fontWeight: 'bold' },
  btnUpload: { backgroundColor: '#e2e8f0', paddingVertical: 13, borderRadius: 10, alignItems: 'center', borderStyle: 'dashed', borderWidth: 1, borderColor: '#64748b' },
  btnUploadText: { color: '#334155', fontWeight: '700', fontSize: 13 },
  progressContainer: { marginTop: 12 },
  progressText: { fontSize: 12, color: '#2563eb', fontWeight: 'bold', marginBottom: 4 },
  progressBarBg: { height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#2563eb' },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#f8fafc' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#ffffff', borderRadius: 20, maxHeight: '88%', overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14, backgroundColor: '#0f172a' },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#ffffff' },
  modalCloseText: { fontSize: 18, fontWeight: '800', color: '#cbd5e1', paddingHorizontal: 4 },
  modalBody: { padding: 16 },
  modalFooter: { flexDirection: 'row', gap: 10, padding: 14, borderTopWidth: 1, borderTopColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  modalCancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center', backgroundColor: '#ffffff' },
  modalCancelText: { fontSize: 14, fontWeight: '700', color: '#475569' },
  modalSaveBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center', backgroundColor: '#059669' },
  modalSaveText: { fontSize: 14, fontWeight: '800', color: '#ffffff' },
});
