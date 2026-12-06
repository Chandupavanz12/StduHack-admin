import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert, Image, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../contexts/AuthContext.jsx';
import { apiFetch } from '../api/client.js';
import MathText from '../components/MathText.jsx';
import { API_BASE_URL } from '../config/env.js';

export default function AdminTestQuestionsEditorScreen() {
  const { testId } = useLocalSearchParams();
  const router = useRouter();
  const { token } = useAuth();
  
  const [test, setTest] = useState({ id: testId, title: 'Loading...' });
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const loadQuestions = async () => {
    try {
      setLoading(true);
      const res = await apiFetch(`/api/admin/tests/${testId}/questions`, { token });
      setQuestions(res.questions || []);
      // If we don't have the test title, we could fetch it, but usually the parent passes it. We'll just display 'Test Questions' for simplicity.
      setTest({ id: testId, title: `Test ${testId}` }); 
    } catch (err) {
      setError(err?.message || 'Failed to load questions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (testId) {
      loadQuestions();
    }
  }, [testId, token]);

  const updateQuestionState = (idx, updates) => {
    const next = [...questions];
    next[idx] = { ...next[idx], ...updates };
    setQuestions(next);
  };

  const uploadQuestionImage = async (idx) => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
      });
      if (picked.canceled || !picked.assets || !picked.assets[0]) return;
      const file = picked.assets[0];
      updateQuestionState(idx, { uploading: true, uploadError: '' });
      const formData = new FormData();
      const fileName = file.fileName || `question_${Date.now()}.jpg`;
      if (Platform.OS === 'web') {
        const resp = await fetch(file.uri);
        const blob = await resp.blob();
        formData.append('file', blob, fileName);
      } else {
        formData.append('file', {
          uri: file.uri,
          name: fileName,
          type: file.mimeType || 'image/jpeg',
        });
      }
      const res = await apiFetch('/api/admin/upload/specimen-image', {
        token,
        method: 'POST',
        body: formData,
      });
      updateQuestionState(idx, { imageUrl: res?.url || res?.imageUrl || '', uploading: false });
    } catch (err) {
      updateQuestionState(idx, { uploadError: err?.message || 'Failed to upload image', uploading: false });
    }
  };

  const saveQuestion = async (idx) => {
    const q = questions[idx];
    updateQuestionState(idx, { saving: true, saveError: '', saveSuccess: false });
    try {
      await apiFetch(`/api/admin/tests/${testId}/questions/${q.id}`, {
        token,
        method: 'PUT',
        body: {
          questionText: q.questionText,
          imageUrl: q.imageUrl,
          optionA: q.optionA,
          optionB: q.optionB,
          optionC: q.optionC,
          optionD: q.optionD,
          correctOption: q.correctOption,
        }
      });
      updateQuestionState(idx, { saving: false, saveSuccess: true });
      setTimeout(() => updateQuestionState(idx, { saveSuccess: false }), 3000);
    } catch (err) {
      updateQuestionState(idx, { saving: false, saveError: err?.message || 'Failed to update' });
    }
  };

  const deleteQuestion = (q) => {
    const doDelete = async () => {
      try {
        await apiFetch(`/api/admin/tests/${testId}/questions/${q.id}`, { token, method: 'DELETE' });
        setQuestions((prev) => prev.filter((item) => item.id !== q.id));
      } catch (err) {
        Alert.alert('Error', err?.message || 'Failed to delete question');
      }
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (window.confirm('Are you sure you want to delete this question?')) doDelete();
      return;
    }
    Alert.alert('Delete', 'Are you sure you want to delete this question?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  };

  const addQuestion = async () => {
    if (adding) return;
    try {
      setAdding(true);
      const res = await apiFetch(`/api/admin/tests/${testId}/questions`, {
        token,
        method: 'POST',
        body: { questionText: 'New Question' }
      });
      const newId = res?.questionId || res?.id;
      if (newId) {
        setQuestions((prev) => [
          ...prev,
          {
            id: newId,
            questionText: 'New Question',
            imageUrl: '',
            optionA: 'Option A',
            optionB: 'Option B',
            optionC: 'Option C',
            optionD: 'Option D',
            correctOption: 'A',
          },
        ]);
      } else {
        await loadQuestions();
      }
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to add question');
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#4f46e5" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
              <TouchableOpacity style={styles.btnBack} onPress={() => router.push('/admin/tests')}>
                <Text style={styles.btnBackText}>← Back</Text>
              </TouchableOpacity>
              <Text style={styles.cardTitle} numberOfLines={1}>Questions</Text>
            </View>
            <TouchableOpacity style={[styles.btnPrimarySmall, adding && { opacity: 0.65 }]} onPress={addQuestion} disabled={adding}>
              <Text style={styles.btnPrimarySmallText}>{adding ? 'Adding...' : '+ Add Q'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.cardBody}>
            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {questions.length === 0 ? (
              <Text style={styles.emptyText}>No questions found for this test.</Text>
            ) : (
              <View style={styles.list}>
                {questions.map((q, idx) => (
                  <View key={q.id || idx} style={styles.qItem}>
                    <View style={styles.qHeader}>
                      <Text style={styles.qTitle}>Question {idx + 1}</Text>
                      <TouchableOpacity onPress={() => deleteQuestion(q)}>
                        <Text style={styles.qDelete}>Delete</Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.label}>Question Text</Text>
                    <TextInput
                      style={styles.input}
                      value={q.questionText || ''}
                      placeholder="Enter question text..."
                      placeholderTextColor="#94a3b8"
                      onChangeText={(v) => updateQuestionState(idx, { questionText: v })}
                      multiline
                    />

                    {/[\\^_$]/.test(q.questionText || '') && (
                      <View style={{ backgroundColor: '#eef2ff', borderRadius: 8, padding: 8, marginTop: 6 }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#4f46e5', marginBottom: 2 }}>PREVIEW</Text>
                        <MathText style={{ fontSize: 14, fontWeight: '600', color: '#0f172a' }}>{q.questionText}</MathText>
                      </View>
                    )}

                    <Text style={styles.label}>Image (Optional)</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity style={[styles.btnUpload, { flex: 1 }]} onPress={() => uploadQuestionImage(idx)} disabled={q.uploading}>
                        <Text style={styles.btnUploadText}>{q.uploading ? 'Uploading...' : q.imageUrl ? 'Change Question Image' : '📷 Upload Question Image'}</Text>
                      </TouchableOpacity>
                      {!!q.imageUrl && (
                        <TouchableOpacity
                          style={[styles.btnUpload, { paddingHorizontal: 14, backgroundColor: '#fee2e2', borderColor: '#fecaca' }]}
                          onPress={() => updateQuestionState(idx, { imageUrl: '' })}
                        >
                          <Text style={[styles.btnUploadText, { color: '#dc2626' }]}>Remove</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    {!!q.uploadError && <Text style={styles.errorTextSmall}>{q.uploadError}</Text>}
                    {!!q.imageUrl && (
                      <Image
                        source={{
                          uri: q.imageUrl.startsWith('http') || q.imageUrl.startsWith('data:')
                            ? q.imageUrl
                            : `${API_BASE_URL}${q.imageUrl.startsWith('/') ? '' : '/'}${q.imageUrl}`,
                        }}
                        style={styles.qImage}
                        resizeMode="contain"
                      />
                    )}

                    {(() => {
                      const isAgriTest = !['puc_', 'kcet_', 'neet_'].some((p) => String(testId || '').toLowerCase().startsWith(p));
                      return (
                        <>
                          <Text style={styles.label}>
                            {isAgriTest ? 'Options (2 per row — tap A/B/C/D to mark correct)' : 'Options (1 per row — tap A/B/C/D to mark correct)'}
                          </Text>
                          <View style={isAgriTest ? { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 } : styles.optionsCol}>
                            {[
                              { key: 'A', field: 'optionA' },
                              { key: 'B', field: 'optionB' },
                              { key: 'C', field: 'optionC' },
                              { key: 'D', field: 'optionD' },
                            ].map((opt) => {
                              const isCorr = String(q.correctOption || 'A').toUpperCase() === opt.key;
                              return (
                                <View key={opt.key} style={[styles.optionRow, isAgriTest && { width: '48.5%' }]}>
                                  <TouchableOpacity
                                    onPress={() => updateQuestionState(idx, { correctOption: opt.key })}
                                    style={[styles.optBadge, isCorr && styles.optBadgeActive]}
                                  >
                                    <Text style={[styles.optBadgeText, isCorr && styles.optBadgeTextActive]}>
                                      {opt.key}{isCorr ? '✓' : ''}
                                    </Text>
                                  </TouchableOpacity>
                                  <TextInput
                                    style={[styles.input, { flex: 1 }]}
                                    value={q[opt.field] || ''}
                                    placeholder={`Option ${opt.key}`}
                                    placeholderTextColor="#94a3b8"
                                    onChangeText={(v) => updateQuestionState(idx, { [opt.field]: v })}
                                  />
                                </View>
                              );
                            })}
                          </View>
                        </>
                      );
                    })()}

                    <View style={styles.qFooter}>
                      <View style={{ flex: 1 }}>
                        {!!q.saveError && <Text style={styles.errorTextSmall}>{q.saveError}</Text>}
                        {!!q.saveSuccess && <Text style={styles.successTextSmall}>Saved!</Text>}
                      </View>
                      <TouchableOpacity style={styles.btnSave} onPress={() => saveQuestion(idx)} disabled={q.saving}>
                        <Text style={styles.btnSaveText}>{q.saving ? 'Saving...' : 'Save Question'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5, elevation: 1 },
  cardHeader: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a', marginLeft: 8, flex: 1 },
  btnBack: { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#f1f5f9', borderRadius: 6 },
  btnBackText: { fontSize: 12, fontWeight: 'bold', color: '#334155' },
  btnPrimarySmall: { backgroundColor: '#4f46e5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  btnPrimarySmallText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  cardBody: { padding: 16 },
  errorBox: { backgroundColor: '#fef2f2', borderColor: '#fecaca', borderWidth: 1, padding: 12, borderRadius: 8, marginBottom: 16 },
  errorText: { color: '#b91c1c', fontSize: 14 },
  emptyText: { color: '#64748b', fontSize: 14, textAlign: 'center' },
  list: { gap: 24 },
  qItem: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 12, padding: 16, backgroundColor: '#f8fafc' },
  qHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  qTitle: { fontSize: 16, fontWeight: 'bold', color: '#0f172a' },
  qDelete: { color: '#dc2626', fontSize: 12, fontWeight: 'bold' },
  label: { fontSize: 12, fontWeight: 'bold', color: '#64748b', textTransform: 'uppercase', marginBottom: 6, marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#fff' },
  btnUpload: { backgroundColor: '#e2e8f0', paddingVertical: 10, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1', borderStyle: 'dashed' },
  btnUploadText: { color: '#475569', fontSize: 12, fontWeight: '600' },
  qImage: { width: '100%', height: 150, marginTop: 12, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0' },
  optionsCol: { gap: 10 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  optBadge: { width: 42, height: 42, borderRadius: 10, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' },
  optBadgeActive: { backgroundColor: '#16a34a' },
  optBadgeText: { fontSize: 13, fontWeight: '800', color: '#334155' },
  optBadgeTextActive: { color: '#fff' },
  qFooter: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 16, borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 16 },
  btnSave: { backgroundColor: '#2563eb', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  btnSaveText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  errorTextSmall: { color: '#dc2626', fontSize: 12 },
  successTextSmall: { color: '#16a34a', fontSize: 12, fontWeight: 'bold' },
});
