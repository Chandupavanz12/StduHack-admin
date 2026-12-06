import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Alert, Image, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch, uploadFormDataWithProgress } from '../api/client.js';
import AdminCRUDPage from '../components/AdminCRUDPage.jsx';
import ReorderModal from '../components/ReorderModal.jsx';
import { API_BASE_URL } from '../config/env.js';
import { getChaptersForExamSubject } from '../constants/chapters.js';
import { useAuth } from '../contexts/AuthContext.jsx';

const EXAM_SUBJECTS = {
  puc: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  kcet: ['Physics', 'Chemistry', 'Mathematics', 'Biology'],
  neet: ['Physics', 'Chemistry', 'Botany', 'Zoology'], // Strictly NO Mathematics!
  agri: ['General'],
};

export default function AdminMaterialsScreen() {
  const { token } = useAuth();
  const [selectedExam, setSelectedExam] = useState('agri'); // 'agri' | 'puc' | 'kcet' | 'neet'
  const [selectedSubject, setSelectedSubject] = useState('General');
  const [selectedPucYear, setSelectedPucYear] = useState('2nd_puc'); // '1st_puc' | '2nd_puc' (for KCET)
  const [selectedChapter, setSelectedChapter] = useState('');
  const [chapterPickerOpen, setChapterPickerOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [accessType, setAccessType] = useState('free');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingThumb, setIsUploadingThumb] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [reorderItems, setReorderItems] = useState([]);
  const [reorderSaving, setReorderSaving] = useState(false);

  // Rich Edit Material Modal state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editPucYear, setEditPucYear] = useState('2nd_puc');
  const [editChapter, setEditChapter] = useState('');
  const [editChapterPickerOpen, setEditChapterPickerOpen] = useState(false);
  const [editAccessType, setEditAccessType] = useState('free');
  const [editPdfUrl, setEditPdfUrl] = useState('');
  const [editType, setEditType] = useState('pdf');
  const [editSaving, setEditSaving] = useState(false);

  const openEditModal = (item) => {
    const rawSubj = String(item.rawSubject || item.subject || '').split('•')[0].trim();
    const matchedSubj =
      (EXAM_SUBJECTS[selectedExam] || []).find(
        (s) => s.toLowerCase() === rawSubj.toLowerCase()
      ) || rawSubj || (EXAM_SUBJECTS[selectedExam]?.[0] || 'General');

    const resolvedAccess =
      item.is_free === false ||
        String(item.accessType || item.access_type || '').toLowerCase() === 'paid'
        ? 'paid'
        : 'free';

    setEditItem(item);
    setEditTitle(item.title || '');
    setEditSubject(matchedSubj);
    setEditPucYear(item.puc_year || item.pucYear || '2nd_puc');
    setEditChapter(item.chapter || '');
    setEditChapterPickerOpen(false);
    setEditAccessType(resolvedAccess);
    setEditPdfUrl(item.pdf_url || item.pdfUrl || '');
    setEditType(item.type || 'pdf');
    setEditModalVisible(true);
  };

  const saveEditMaterial = async () => {
    if (!editItem) return;
    if (!editTitle.trim()) {
      Alert.alert('Required', 'Please enter a title');
      return;
    }
    try {
      setEditSaving(true);
      if (selectedExam !== 'agri') {
        await apiFetch(`/api/admin/exam/materials/${editItem.id}?exam=${selectedExam}`, {
          token,
          method: 'PUT',
          body: {
            exam: selectedExam,
            title: editTitle.trim(),
            subject: editSubject.toLowerCase().trim(),
            pdf_url: editPdfUrl.trim(),
            type: editType.trim() || 'pdf',
            is_free: editAccessType === 'free',
            chapter: selectedExam !== 'agri' ? editChapter || null : null,
            puc_year: selectedExam === 'kcet' || selectedExam === 'neet' ? editPucYear : selectedExam === 'puc' ? '2nd_puc' : null,
          },
        });
      } else {
        await apiFetch(`/api/admin/materials/${editItem.id}`, {
          token,
          method: 'PUT',
          body: {
            title: editTitle.trim(),
            subject: editSubject.trim() || 'General',
            pdf_url: editPdfUrl.trim(),
            type: editType.trim() || 'pdf',
            access_type: editAccessType,
          },
        });
      }
      setEditModalVisible(false);
      setEditItem(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update material');
    } finally {
      setEditSaving(false);
    }
  };

  const openReorder = async () => {
    try {
      const ep = selectedExam === 'agri' ? '/api/admin/materials' : `/api/admin/exam/materials?exam=${selectedExam}`;
      const res = await apiFetch(ep, { token });
      setReorderItems(Array.isArray(res?.materials) ? res.materials : []);
      setReorderOpen(true);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to load materials for reordering');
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
          type: 'materials',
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

  const toggleMaterialStatus = async (item) => {
    const nextStatus = String(item.status || 'active').toLowerCase() === 'inactive' ? 'active' : 'inactive';
    try {
      if (selectedExam === 'agri') {
        await apiFetch(`/api/admin/materials/${item.id}`, {
          token,
          method: 'PUT',
          body: { status: nextStatus },
        });
      } else {
        await apiFetch(`/api/admin/exam/materials/${item.id}?exam=${selectedExam}`, {
          token,
          method: 'PUT',
          body: { exam: selectedExam, status: nextStatus },
        });
      }
      setRefreshTick((t) => t + 1);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update material status');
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
        formData.append('file', blob, file.name || `material_${Date.now()}.pdf`);
      } else {
        formData.append('file', {
          uri: file.uri,
          name: file.name || `material_${Date.now()}.pdf`,
          type: file.mimeType || 'application/pdf',
        });
      }

      const endpoint = accessType === 'paid' ? '/api/admin/upload/material-private' : '/api/admin/upload/material-pdf';
      const res = await uploadFormDataWithProgress(endpoint, {
        token,
        formData,
        onProgress: (pct) => setUploadProgress(pct),
      });

      setPdfUrl(res?.url || res?.ref || '');
      setUploadProgress(100);
      Alert.alert('Success', 'PDF uploaded successfully.');
    } catch (err) {
      console.error(err);
      Alert.alert('Upload Failed', err?.message || 'Failed to upload PDF.');
    } finally {
      setIsUploading(false);
      setTimeout(() => setUploadProgress(0), 1000);
    }
  };

  const handleUploadThumbnail = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission Required', 'Please allow photo library access to upload a thumbnail.');
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });
      if (picked.canceled || !picked.assets || !picked.assets[0]) return;
      const asset = picked.assets[0];
      setIsUploadingThumb(true);

      const formData = new FormData();
      if (Platform.OS === 'web') {
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        formData.append('file', blob, asset.fileName || `thumb_${Date.now()}.jpg`);
      } else {
        formData.append('file', {
          uri: asset.uri,
          name: asset.fileName || `thumb_${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        });
      }

      const res = await apiFetch('/api/admin/upload/specimen-image', {
        token,
        method: 'POST',
        body: formData,
      });
      setThumbnailUrl(res?.url || res?.imageUrl || '');
      Alert.alert('Success', 'Thumbnail uploaded successfully.');
    } catch (err) {
      Alert.alert('Upload Failed', err?.message || 'Failed to upload thumbnail image.');
    } finally {
      setIsUploadingThumb(false);
    }
  };

  const fields = [
    { name: 'title', label: 'Title', type: 'text' },
    { name: 'subject', label: 'Subject', type: 'text' },
    { name: 'type', label: 'Type', type: 'text', placeholder: 'pdf / notes' },
    { name: 'accessType', label: 'Access', type: 'text', placeholder: 'free / paid' },
  ];

  const subjectsForExam = EXAM_SUBJECTS[selectedExam] || ['General'];
  const chaptersForSelection = getChaptersForExamSubject(selectedExam, selectedSubject, selectedPucYear);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>

        {/* Upload Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Upload Study Material</Text>
          </View>
          <View style={styles.cardBody}>

            {/* Target Exam Selector */}
            <Text style={styles.label}>1. Target Exam</Text>
            <View style={styles.examRow}>
              {['agri', 'puc', 'kcet', 'neet'].map((ex) => (
                <TouchableOpacity
                  key={ex}
                  style={[styles.examBtn, selectedExam === ex && styles.examBtnActive]}
                  onPress={() => {
                    setSelectedExam(ex);
                    setSelectedSubject(EXAM_SUBJECTS[ex]?.[0] || 'General');
                    setSelectedChapter('');
                    setChapterPickerOpen(false);
                  }}
                >
                  <Text style={[styles.examBtnText, selectedExam === ex && styles.examBtnTextActive]}>
                    {ex === 'agri' ? 'Agri Practical' : ex.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Subject Selector for PUC, KCET, NEET */}
            {selectedExam !== 'agri' && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.label}>2. Subject</Text>
                <View style={styles.subRow}>
                  {subjectsForExam.map((sub) => (
                    <TouchableOpacity
                      key={sub}
                      style={[styles.subBtn, selectedSubject === sub && styles.subBtnActive]}
                      onPress={() => {
                        setSelectedSubject(sub);
                        setSelectedChapter('');
                        setChapterPickerOpen(false);
                      }}
                    >
                      <Text style={[styles.subBtnText, selectedSubject === sub && styles.subBtnTextActive]}>
                        {sub}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* 1st PUC / 2nd PUC Toggle for KCET & NEET */}
            {(selectedExam === 'kcet' || selectedExam === 'neet') && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.label}>2b. PUC Year ({selectedExam.toUpperCase()})</Text>
                <View style={styles.subRow}>
                  {[
                    { key: '1st_puc', label: '1st PUC' },
                    { key: '2nd_puc', label: '2nd PUC' },
                  ].map((yr) => (
                    <TouchableOpacity
                      key={yr.key}
                      style={[styles.subBtn, selectedPucYear === yr.key && styles.subBtnActive]}
                      onPress={() => {
                        setSelectedPucYear(yr.key);
                        setSelectedChapter('');
                        setChapterPickerOpen(false);
                      }}
                    >
                      <Text style={[styles.subBtnText, selectedPucYear === yr.key && styles.subBtnTextActive]}>
                        {yr.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Optional Predefined Chapter Selector for PUC, KCET & NEET */}
            {selectedExam !== 'agri' && chaptersForSelection.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.label}>2c. Chapter (Optional — leave empty for Universal)</Text>
                <TouchableOpacity
                  style={styles.chapterDropdownTrigger}
                  onPress={() => setChapterPickerOpen((prev) => !prev)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.chapterDropdownText} numberOfLines={1}>
                    {selectedChapter ? selectedChapter : 'None (Universal — All Chapters)'}
                  </Text>
                  <Text style={styles.chapterDropdownArrow}>{chapterPickerOpen ? '▲' : '▼'}</Text>
                </TouchableOpacity>

                {chapterPickerOpen && (
                  <View style={styles.chapterDropdownList}>
                    <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                      <TouchableOpacity
                        style={[styles.chapterOption, !selectedChapter && styles.chapterOptionActive]}
                        onPress={() => {
                          setSelectedChapter('');
                          setChapterPickerOpen(false);
                        }}
                      >
                        <Text style={[styles.chapterOptionText, !selectedChapter && styles.chapterOptionTextActive]}>
                          None (Universal — All Chapters)
                        </Text>
                      </TouchableOpacity>
                      {chaptersForSelection.map((ch, idx) => {
                        const active = selectedChapter === ch;
                        return (
                          <TouchableOpacity
                            key={ch}
                            style={[styles.chapterOption, active && styles.chapterOptionActive]}
                            onPress={() => {
                              setSelectedChapter(ch);
                              setChapterPickerOpen(false);
                            }}
                          >
                            <Text style={[styles.chapterOptionText, active && styles.chapterOptionTextActive]}>
                              {idx + 1}. {ch}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </View>
            )}

            <Text style={[styles.label, { marginTop: 12 }]}>3. Access Type</Text>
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
              <Text style={styles.btnUploadText}>{isUploading ? 'Uploading...' : 'Select PDF File to Upload'}</Text>
            </TouchableOpacity>

            {isUploading && (
              <View style={styles.progressContainer}>
                <Text style={styles.progressText}>Uploading: {uploadProgress}%</Text>
                <View style={styles.progressBarBg}>
                  <View style={[styles.progressBarFill, { width: `${uploadProgress}%` }]} />
                </View>
              </View>
            )}

            <View style={styles.resultBox}>
              <Text style={styles.label}>PDF URL / Uploaded Reference:</Text>
              <TextInput
                style={styles.input}
                value={pdfUrl}
                onChangeText={setPdfUrl}
                placeholder="Upload PDF above or paste PDF URL"
                placeholderTextColor="#94a3b8"
              />
            </View>

            <Text style={[styles.label, { marginTop: 14 }]}>4. Thumbnail Image (Optional)</Text>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <TouchableOpacity
                style={[styles.btnUpload, { flex: 1 }]}
                onPress={handleUploadThumbnail}
                disabled={isUploadingThumb}
              >
                <Text style={styles.btnUploadText}>
                  {isUploadingThumb ? 'Uploading Thumbnail...' : thumbnailUrl ? 'Change Thumbnail Image' : 'Upload Thumbnail (Optional)'}
                </Text>
              </TouchableOpacity>
              {!!thumbnailUrl && (
                <TouchableOpacity
                  onPress={() => setThumbnailUrl('')}
                  style={{ backgroundColor: '#fee2e2', paddingHorizontal: 12, paddingVertical: 12, borderRadius: 8 }}
                >
                  <Text style={{ color: '#dc2626', fontWeight: '700', fontSize: 12 }}>Remove</Text>
                </TouchableOpacity>
              )}
            </View>
            {!!thumbnailUrl && (
              <View style={{ marginTop: 10, alignItems: 'flex-start' }}>
                <Image
                  source={{
                    uri:
                      thumbnailUrl.startsWith('http') || thumbnailUrl.startsWith('data:')
                        ? thumbnailUrl
                        : `${API_BASE_URL}${thumbnailUrl.startsWith('/') ? '' : '/'}${thumbnailUrl}`,
                  }}
                  style={{ width: 160, height: 220, borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#f8fafc' }}
                  resizeMode="contain"
                />
              </View>
            )}
            <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={openReorder}
                style={{ backgroundColor: '#eef2ff', borderWidth: 1, borderColor: '#c7d2fe', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 }}
              >
                <Text style={{ color: '#4338ca', fontWeight: '800', fontSize: 12.5 }}>↕️ Reorder Materials ({selectedExam.toUpperCase()})</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <AdminCRUDPage
          key={`${selectedExam}-${refreshTick}`}
          title={`Materials (${selectedExam.toUpperCase()})`}
          apiEndpoint="materials"
          endpointPath={selectedExam === 'agri' ? 'materials' : `exam/materials?exam=${selectedExam}`}
          deleteEndpointPath={selectedExam === 'agri' ? 'materials' : `exam/materials?exam=${selectedExam}`}
          fields={fields}
          renderItemActions={(item) => {
            const isInactive = String(item.status || 'active').toLowerCase() === 'inactive';
            const isFree =
              item.is_free === true ||
              item.isFree === true ||
              String(item.accessType || item.access_type || '').toLowerCase() === 'free';
            const rawThumb = item.thumbnailUrl || item.thumbnail_url || '';
            const thumbUri = rawThumb
              ? (String(rawThumb).startsWith('http') || String(rawThumb).startsWith('data:')
                ? rawThumb
                : `${API_BASE_URL}${String(rawThumb).startsWith('/') ? '' : '/'}${rawThumb}`)
              : '';
            return (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {!!thumbUri && (
                  <Image
                    source={{ uri: thumbUri }}
                    style={{ width: 56, height: 76, borderRadius: 8, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#f8fafc' }}
                    resizeMode="contain"
                  />
                )}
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
                  onPress={() => toggleMaterialStatus(item)}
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
            title: '',
            pdf_url: pdfUrl || '',
            subject: selectedSubject || 'General',
            type: 'pdf',
            accessType: accessType || 'free'
          }}
          onFormChange={(next) => {
            if (next?.accessType && next.accessType !== accessType) {
              setAccessType(next.accessType);
            }
          }}
          listTransform={(m) => {
            const yrLabel =
              (selectedExam === 'kcet' || selectedExam === 'neet') && m.puc_year === '1st_puc'
                ? '1st PUC • '
                : (selectedExam === 'kcet' || selectedExam === 'neet') && m.puc_year === '2nd_puc'
                  ? '2nd PUC • '
                  : '';
            const chLabel =
              selectedExam !== 'agri'
                ? m.chapter
                  ? ` • ${yrLabel}${m.chapter}`
                  : ' • Universal (All Chapters)'
                : '';
            return {
              ...m,
              rawSubject: m.subject || '',
              subject: `${m.subject || ''}${chLabel}`,
              accessType: m.accessType || m.access_type || (m.is_free === false ? 'paid' : 'free'),
            };
          }}
          onEditModal={openEditModal}
          customCreateHandler={async (data) => {
            let created;
            if (selectedExam !== 'agri') {
              // Store in PostgreSQL DB 1 (PUC) or DB 2 (KCET/NEET)
              created = await apiFetch('/api/admin/exam/materials', {
                token,
                method: 'POST',
                body: {
                  exam: selectedExam,
                  subject: selectedSubject.toLowerCase(),
                  title: data.title,
                  pdf_url: pdfUrl || data.pdf_url,
                  thumbnail_url: thumbnailUrl || null,
                  type: data.type || 'pdf',
                  is_free: (data.accessType || accessType) === 'free',
                  chapter: selectedExam !== 'agri' ? selectedChapter || null : null,
                  puc_year: selectedExam === 'kcet' || selectedExam === 'neet' ? selectedPucYear : selectedExam === 'puc' ? '2nd_puc' : null,
                },
              });
            } else {
              // Store in MongoDB Atlas (Agri Practical)
              const payload = {
                title: data.title,
                pdf_url: pdfUrl || data.pdf_url,
                thumbnailUrl: thumbnailUrl || null,
                subject: data.subject || selectedSubject,
                type: data.type || 'pdf',
                access_type: data.accessType || accessType || 'free'
              };
              created = await apiFetch('/api/admin/materials', { token, method: 'POST', body: payload });
            }
            setThumbnailUrl('');
            setSelectedChapter('');
            return created;
          }}
        />

        <ReorderModal
          visible={reorderOpen}
          title={`Reorder Materials (${selectedExam.toUpperCase()})`}
          items={reorderItems}
          saving={reorderSaving}
          onClose={() => setReorderOpen(false)}
          onSave={saveReorder}
        />

        {/* Edit Material Modal */}
        <Modal
          visible={editModalVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setEditModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Edit Study Material ({selectedExam.toUpperCase()})</Text>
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
                    placeholder="Material title"
                    placeholderTextColor="#94a3b8"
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
                            onPress={() => {
                              setEditSubject(sub);
                              setEditChapter('');
                              setEditChapterPickerOpen(false);
                            }}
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

                {(selectedExam === 'kcet' || selectedExam === 'neet') && (
                  <View>
                    <Text style={styles.label}>PUC Year ({selectedExam.toUpperCase()})</Text>
                    <View style={styles.subRow}>
                      {[
                        { key: '1st_puc', label: '1st PUC' },
                        { key: '2nd_puc', label: '2nd PUC' },
                      ].map((yr) => (
                        <TouchableOpacity
                          key={yr.key}
                          style={[styles.subBtn, editPucYear === yr.key && styles.subBtnActive]}
                          onPress={() => {
                            setEditPucYear(yr.key);
                            setEditChapter('');
                            setEditChapterPickerOpen(false);
                          }}
                        >
                          <Text style={[styles.subBtnText, editPucYear === yr.key && styles.subBtnTextActive]}>
                            {yr.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {selectedExam !== 'agri' && (() => {
                  const editChapters = getChaptersForExamSubject(selectedExam, editSubject, editPucYear);
                  if (!editChapters.length) return null;
                  return (
                    <View>
                      <Text style={styles.label}>Chapter (Optional — empty = Universal)</Text>
                      <TouchableOpacity
                        style={styles.chapterDropdownTrigger}
                        onPress={() => setEditChapterPickerOpen((p) => !p)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.chapterDropdownText} numberOfLines={1}>
                          {editChapter ? editChapter : 'None (Universal — All Chapters)'}
                        </Text>
                        <Text style={styles.chapterDropdownArrow}>{editChapterPickerOpen ? '▲' : '▼'}</Text>
                      </TouchableOpacity>

                      {editChapterPickerOpen && (
                        <View style={styles.chapterDropdownList}>
                          <ScrollView nestedScrollEnabled style={{ maxHeight: 200 }}>
                            <TouchableOpacity
                              style={[styles.chapterOption, !editChapter && styles.chapterOptionActive]}
                              onPress={() => {
                                setEditChapter('');
                                setEditChapterPickerOpen(false);
                              }}
                            >
                              <Text style={[styles.chapterOptionText, !editChapter && styles.chapterOptionTextActive]}>
                                None (Universal — All Chapters)
                              </Text>
                            </TouchableOpacity>
                            {editChapters.map((ch, idx) => {
                              const active = editChapter === ch;
                              return (
                                <TouchableOpacity
                                  key={ch}
                                  style={[styles.chapterOption, active && styles.chapterOptionActive]}
                                  onPress={() => {
                                    setEditChapter(ch);
                                    setEditChapterPickerOpen(false);
                                  }}
                                >
                                  <Text style={[styles.chapterOptionText, active && styles.chapterOptionTextActive]}>
                                    {idx + 1}. {ch}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </ScrollView>
                        </View>
                      )}
                    </View>
                  );
                })()}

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
                  <Text style={styles.label}>PDF URL</Text>
                  <TextInput
                    style={styles.input}
                    value={editPdfUrl}
                    onChangeText={setEditPdfUrl}
                    placeholder="PDF URL"
                    placeholderTextColor="#94a3b8"
                  />
                </View>

                <View>
                  <Text style={styles.label}>Type</Text>
                  <TextInput
                    style={styles.input}
                    value={editType}
                    onChangeText={setEditType}
                    placeholder="pdf / notes"
                    placeholderTextColor="#94a3b8"
                  />
                </View>
              </ScrollView>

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
                  onPress={saveEditMaterial}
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

  subRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  subBtn: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  subBtnActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  subBtnText: { fontSize: 12, fontWeight: '800', color: '#475569' },
  subBtnTextActive: { color: '#ffffff' },

  accessBtns: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  accessBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  accessBtnActive: { backgroundColor: '#eff6ff', borderColor: '#3b82f6' },
  accessBtnText: { fontSize: 14, color: '#475569', fontWeight: '500' },
  accessBtnTextActive: { color: '#2563eb', fontWeight: 'bold' },
  btnUpload: { backgroundColor: '#e2e8f0', paddingVertical: 12, borderRadius: 8, alignItems: 'center', borderStyle: 'dashed', borderWidth: 1, borderColor: '#94a3b8' },
  btnUploadText: { color: '#475569', fontWeight: '600' },
  progressContainer: { marginTop: 12 },
  progressText: { fontSize: 12, color: '#2563eb', fontWeight: 'bold', marginBottom: 4 },
  progressBarBg: { height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#2563eb' },
  resultBox: { marginTop: 16 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#f8fafc' },
  chapterDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#f8fafc',
  },
  chapterDropdownText: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0f172a', marginRight: 8 },
  chapterDropdownArrow: { fontSize: 12, fontWeight: '800', color: '#64748b' },
  chapterDropdownList: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  chapterOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  chapterOptionActive: { backgroundColor: '#eff6ff' },
  chapterOptionText: { fontSize: 13, color: '#334155', fontWeight: '600' },
  chapterOptionTextActive: { color: '#1d4ed8', fontWeight: '800' },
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
