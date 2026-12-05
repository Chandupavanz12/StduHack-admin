import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Alert, Platform } from 'react-native';
import AdminCRUDPage from '../components/AdminCRUDPage.jsx';
import ReorderModal from '../components/ReorderModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { apiFetch, uploadFormDataWithProgress } from '../api/client.js';
import * as DocumentPicker from 'expo-document-picker';

const EXAM_SUBJECTS = {
  puc: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  kcet: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  neet: ['Physics', 'Chemistry', 'Biology'], // Strictly NO Mathematics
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
        { name: 'accessType', label: 'Access (free/paid)', type: 'text', placeholder: 'free or paid' },
      ]
    : [
        { name: 'title', label: 'Title', type: 'text', placeholder: 'e.g. KCET 2024 Physics Paper' },
        { name: 'year', label: 'Year', type: 'text', placeholder: 'e.g. 2024' },
        { name: 'accessType', label: 'Access (free/paid)', type: 'text', placeholder: 'free or paid' },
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
          deleteEndpointPath={isAgri ? 'pyqs' : `exam/pyqs`}
          fields={fields}
          renderItemActions={(item) => {
            const isInactive = String(item.status || 'active').toLowerCase() === 'inactive';
            return (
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
            );
          }}
          initialForm={{
            centre_name: isAgri ? 'General' : '',
            year: '2025',
            title: '',
            subject: selectedSubject || 'General',
            accessType: accessType || 'paid',
            status: 'active',
          }}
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
                  is_free: (data.accessType || accessType) === 'free',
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
                access_type: data.accessType || accessType || 'paid',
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
});
