import * as DocumentPicker from 'expo-document-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';

// Predefined professional banner templates
const BANNER_TEMPLATES = [
  {
    id: 'emerald-dream',
    name: 'Emerald Dream',
    bgStart: '#07162c',
    bgEnd: '#059669',
    badge: 'Study & Grow',
  },
  {
    id: 'indigo-ace',
    name: 'Midnight Indigo',
    bgStart: '#1e1b4b',
    bgEnd: '#4338ca',
    badge: 'Top Ranks',
  },
  {
    id: 'cyan-rank',
    name: 'Ocean Cyan',
    bgStart: '#082f49',
    bgEnd: '#0284c7',
    badge: 'Target Rank',
  },
  {
    id: 'rose-success',
    name: 'Crimson Rose',
    bgStart: '#4c0519',
    bgEnd: '#e11d48',
    badge: 'Medical Pro',
  },
  {
    id: 'amber-gold',
    name: 'Obsidian Amber',
    bgStart: '#291500',
    bgEnd: '#d97706',
    badge: 'Score Booster',
  },
  {
    id: 'violet-future',
    name: 'Electric Violet',
    bgStart: '#2e1065',
    bgEnd: '#7c3aed',
    badge: 'Achieve More',
  },
];

const ROUTE_EXAM_OPTIONS = [
  { id: 'all', label: 'All Exams (General)' },
  { id: 'puc', label: 'PUC' },
  { id: 'kcet', label: 'KCET' },
  { id: 'neet', label: 'NEET' },
  { id: 'agri', label: 'Agri Practical' },
];

const ROUTES_BY_EXAM = {
  all: [
    { label: 'Home / Student Dashboard', route: '/student/dashboard' },
    { label: 'Study Materials (All Exams)', route: '/student/materials' },
    { label: 'Mock Tests (All Exams)', route: '/student/tests' },
    { label: 'Previous Year Papers (All Exams)', route: '/student/pyqs' },
    { label: 'Video Guidance (All Exams)', route: '/student/videos' },
    { label: 'Progress & Analytics', route: '/student/progress' },
  ],
  puc: [
    { label: 'PUC Exam Overview', route: '/student/exam/puc' },
    { label: 'PUC Video Guidance', route: '/student/videos?exam=puc' },
    { label: 'PUC Study Materials', route: '/student/exam/puc?module=materials' },
    { label: 'PUC Mock Tests', route: '/student/exam/puc?module=tests' },
    { label: 'PUC Previous Year Papers', route: '/student/exam/puc?module=pyqs' },
    { label: 'PUC Subscription Plans', route: '/student/exam/puc?module=plans' },
  ],
  kcet: [
    { label: 'KCET Exam Overview', route: '/student/exam/kcet' },
    { label: 'KCET Study Materials', route: '/student/exam/kcet?module=materials' },
    { label: 'KCET Mock Tests', route: '/student/exam/kcet?module=tests' },
    { label: 'KCET Previous Year Papers', route: '/student/exam/kcet?module=pyqs' },
    { label: 'KCET Subscription Plans', route: '/student/exam/kcet?module=plans' },
  ],
  neet: [
    { label: 'NEET Exam Overview', route: '/student/exam/neet' },
    { label: 'NEET Study Materials', route: '/student/exam/neet?module=materials' },
    { label: 'NEET Mock Tests', route: '/student/exam/neet?module=tests' },
    { label: 'NEET Previous Year Papers', route: '/student/exam/neet?module=pyqs' },
    { label: 'NEET Subscription Plans', route: '/student/exam/neet?module=plans' },
  ],
  agri: [
    { label: 'Agri Exam Overview', route: '/student/exam/agri' },
    { label: 'Agri Video Guidance', route: '/student/videos?exam=agri' },
    { label: 'Agri Study Materials', route: '/student/materials?exam=agri' },
    { label: 'Agri Mock Tests', route: '/student/tests?exam=agri' },
    { label: 'Agri Previous Year Papers', route: '/student/pyqs?exam=agri' },
    { label: 'Agri Subscription Plans', route: '/student/premium' },
  ],
};

export default function AdminBannersScreen() {
  const { token } = useAuth();
  const router = useRouter();

  const [banners, setBanners] = useState([]);
  const [popupBanners, setPopupBanners] = useState([]);
  const [bannerTab, setBannerTab] = useState('promo'); // 'promo' | 'popup'
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Long Popup Ad Banner State
  const [popupImageUrl, setPopupImageUrl] = useState('');
  const [popupUploading, setPopupUploading] = useState(false);
  const [popupCtaText, setPopupCtaText] = useState('');
  const [popupRouteExam, setPopupRouteExam] = useState('all');
  const [popupActionRoute, setPopupActionRoute] = useState('/student/dashboard');
  const [popupExamDropdownOpen, setPopupExamDropdownOpen] = useState(false);
  const [popupPageDropdownOpen, setPopupPageDropdownOpen] = useState(false);
  const [popupSaving, setPopupSaving] = useState(false);

  // Form State
  const [selectedTemplate, setSelectedTemplate] = useState(BANNER_TEMPLATES[0]);
  const [exam, setExam] = useState('global'); // 'global' | 'puc' | 'kcet' | 'neet' | 'agri'
  const [title, setTitle] = useState('');
  const [highlightText, setHighlightText] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [buttonText, setButtonText] = useState('Start Learning >');
  const [routeExam, setRouteExam] = useState('all');
  const [actionRoute, setActionRoute] = useState('/student/dashboard');
  const [examDropdownOpen, setExamDropdownOpen] = useState(false);
  const [pageDropdownOpen, setPageDropdownOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  const loadBanners = async () => {
    try {
      setLoading(true);
      setError('');
      const [res, popupRes] = await Promise.all([
        apiFetch('/api/admin/banners', { token }),
        apiFetch('/api/admin/popup-banners', { token }).catch(() => null),
      ]);
      setBanners(Array.isArray(res?.banners) ? res.banners : []);
      setPopupBanners(Array.isArray(popupRes?.popupBanners) ? popupRes.popupBanners : []);
    } catch (err) {
      setError(err?.message || 'Failed to load banners');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadPopupImage = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'image/*',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      setPopupUploading(true);
      const formData = new FormData();
      formData.append('file', {
        uri: file.uri,
        name: file.name || 'popup-banner.jpg',
        type: file.mimeType || 'image/jpeg',
      });
      const res = await apiFetch('/api/admin/upload/specimen-image', {
        token,
        method: 'POST',
        body: formData,
      });
      setPopupImageUrl(res?.url || '');
      Alert.alert('Uploaded', 'Banner image uploaded successfully.');
    } catch (err) {
      Alert.alert('Upload Failed', err?.message || 'Could not upload image');
    } finally {
      setPopupUploading(false);
    }
  };

  const handleCreatePopupBanner = async () => {
    if (!popupImageUrl) {
      Alert.alert('Validation Error', 'Please upload an image file for the popup banner.');
      return;
    }
    try {
      setPopupSaving(true);
      await apiFetch('/api/admin/popup-banners', {
        token,
        method: 'POST',
        body: {
          image_url: popupImageUrl,
          cta_text: popupCtaText.trim(),
          action_route: popupCtaText.trim() ? popupActionRoute : '',
          is_active: true,
        },
      });
      setPopupImageUrl('');
      setPopupCtaText('');
      setMessage('Long Popup Ad Banner published!');
      await loadBanners();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to publish popup banner');
    } finally {
      setPopupSaving(false);
    }
  };

  const togglePopupActive = async (pb) => {
    try {
      await apiFetch(`/api/admin/popup-banners/${pb.id}`, {
        token,
        method: 'PUT',
        body: { is_active: !pb.is_active },
      });
      await loadBanners();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to update status');
    }
  };

  const handlePushPopup = async (pb) => {
    try {
      await apiFetch(`/api/admin/popup-banners/${pb.id}/push`, {
        token,
        method: 'POST',
      });
      Alert.alert('Pushed!', 'Banner pushed immediately! Every student will see it on Home right away without waiting 5 hours.');
      await loadBanners();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to push banner');
    }
  };

  const handleDeletePopup = (id) => {
    Alert.alert('Delete Popup Banner', 'Delete this popup ad banner?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiFetch(`/api/admin/popup-banners/${id}`, { token, method: 'DELETE' });
            await loadBanners();
          } catch (err) {
            Alert.alert('Error', err?.message || 'Failed to delete');
          }
        },
      },
    ]);
  };

  useEffect(() => {
    loadBanners();
  }, [token]);

  const handleCreateBanner = async () => {
    if (!title.trim()) {
      Alert.alert('Validation Error', 'Please enter a banner title.');
      return;
    }
    try {
      setSubmitting(true);
      setError('');
      await apiFetch('/api/admin/banners', {
        token,
        method: 'POST',
        body: {
          exam,
          template_id: selectedTemplate.id,
          title: title.trim(),
          highlight_text: highlightText.trim(),
          subtitle: subtitle.trim(),
          button_text: buttonText.trim(),
          action_route: actionRoute.trim(),
          image_url: imageUrl.trim(),
          bg_gradient_start: selectedTemplate.bgStart,
          bg_gradient_end: selectedTemplate.bgEnd,
          is_active: isActive,
        },
      });
      setMessage('Banner created successfully!');
      setCreating(false);
      // Reset form
      setTitle('');
      setHighlightText('');
      setSubtitle('');
      setImageUrl('');
      loadBanners();
    } catch (err) {
      setError(err?.message || 'Failed to create banner');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBanner = (id) => {
    Alert.alert('Delete Banner', 'Are you sure you want to delete this banner?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiFetch(`/api/admin/banners/${id}`, { token, method: 'DELETE' });
            loadBanners();
          } catch (err) {
            Alert.alert('Error', err?.message || 'Failed to delete banner');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin/dashboard'))} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Banner Manager</Text>
          {bannerTab === 'promo' ? (
            <TouchableOpacity
              style={styles.btnAdd}
              onPress={() => setCreating(!creating)}
              activeOpacity={0.8}
            >
              <Text style={styles.btnAddText}>{creating ? 'Cancel' : '+ New Banner'}</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ width: 70 }} />
          )}
        </View>

        {/* Banner Type Switcher */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={() => setBannerTab('promo')}
            style={{
              flex: 1,
              paddingVertical: 10,
              borderRadius: 12,
              alignItems: 'center',
              backgroundColor: bannerTab === 'promo' ? '#0f172a' : '#ffffff',
              borderWidth: 1,
              borderColor: bannerTab === 'promo' ? '#0f172a' : '#e2e8f0',
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '800', color: bannerTab === 'promo' ? '#fff' : '#475569' }}>
              🎨 Promotional Banners
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setBannerTab('popup')}
            style={{
              flex: 1,
              paddingVertical: 10,
              borderRadius: 12,
              alignItems: 'center',
              backgroundColor: bannerTab === 'popup' ? '#059669' : '#ffffff',
              borderWidth: 1,
              borderColor: bannerTab === 'popup' ? '#059669' : '#e2e8f0',
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '800', color: bannerTab === 'popup' ? '#fff' : '#475569' }}>
              📢 Long Popup Ad Banner
            </Text>
          </TouchableOpacity>
        </View>

        {bannerTab === 'popup' && (
          <View style={{ gap: 14 }}>
            <View style={styles.formCard}>
              <Text style={styles.formCardTitle}>Upload Long Popup Ad Banner (5-Hr Interval)</Text>
              <Text style={{ fontSize: 12, color: '#64748b' }}>
                Upload an image file. Students see this exact image as a popup ad on Home every 5 hours. Only the optional CTA button navigates.
              </Text>

              <TouchableOpacity
                onPress={handleUploadPopupImage}
                disabled={popupUploading}
                style={{
                  backgroundColor: '#ecfdf5',
                  borderWidth: 1.5,
                  borderColor: '#10b981',
                  borderRadius: 12,
                  paddingVertical: 14,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#059669', fontWeight: '800', fontSize: 14 }}>
                  {popupUploading ? 'Uploading Image...' : popupImageUrl ? '✓ Image Uploaded (Tap to Change)' : '🖼️ Upload Banner Image File'}
                </Text>
              </TouchableOpacity>

              {!!popupImageUrl && (
                <Image
                  source={{ uri: popupImageUrl }}
                  style={{ width: '100%', height: 260, borderRadius: 14, backgroundColor: '#f1f5f9' }}
                  resizeMode="contain"
                />
              )}

              <Text style={styles.fieldLabel}>CTA Button Text (Optional — e.g. Go Now, Explore Now)</Text>
              <TextInput
                style={styles.input}
                placeholder="Leave blank for no navigation button"
                value={popupCtaText}
                onChangeText={setPopupCtaText}
                placeholderTextColor="#94a3b8"
              />

              {!!popupCtaText.trim() && (
                <>
                  <Text style={styles.fieldLabel}>Select Dashboard Route (When CTA Button Clicked)</Text>
                  <TouchableOpacity
                    style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                    onPress={() => {
                      setPopupExamDropdownOpen((v) => !v);
                      setPopupPageDropdownOpen(false);
                    }}
                  >
                    <Text style={{ color: '#0f172a', fontWeight: '600' }}>
                      {ROUTE_EXAM_OPTIONS.find((e) => e.id === popupRouteExam)?.label || 'Select Exam'}
                    </Text>
                    <Text style={{ color: '#64748b' }}>{popupExamDropdownOpen ? '▲' : '▼'}</Text>
                  </TouchableOpacity>
                  {popupExamDropdownOpen && (
                    <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10 }}>
                      {ROUTE_EXAM_OPTIONS.map((opt) => (
                        <TouchableOpacity
                          key={opt.id}
                          style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}
                          onPress={() => {
                            setPopupRouteExam(opt.id);
                            setPopupActionRoute((ROUTES_BY_EXAM[opt.id] || [])[0]?.route || '/student/dashboard');
                            setPopupExamDropdownOpen(false);
                          }}
                        >
                          <Text style={{ fontWeight: popupRouteExam === opt.id ? '800' : '500', color: '#0f172a' }}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  <TouchableOpacity
                    style={[styles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                    onPress={() => {
                      setPopupPageDropdownOpen((v) => !v);
                      setPopupExamDropdownOpen(false);
                    }}
                  >
                    <Text style={{ color: '#0f172a', fontWeight: '600' }}>
                      {(ROUTES_BY_EXAM[popupRouteExam] || []).find((r) => r.route === popupActionRoute)?.label || popupActionRoute}
                    </Text>
                    <Text style={{ color: '#64748b' }}>{popupPageDropdownOpen ? '▲' : '▼'}</Text>
                  </TouchableOpacity>
                  {popupPageDropdownOpen && (
                    <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10 }}>
                      {(ROUTES_BY_EXAM[popupRouteExam] || []).map((item) => (
                        <TouchableOpacity
                          key={item.route}
                          style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}
                          onPress={() => {
                            setPopupActionRoute(item.route);
                            setPopupPageDropdownOpen(false);
                          }}
                        >
                          <Text style={{ fontWeight: popupActionRoute === item.route ? '800' : '500', color: '#0f172a' }}>
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </>
              )}

              <TouchableOpacity
                onPress={handleCreatePopupBanner}
                disabled={popupSaving}
                style={[styles.btnAdd, { paddingVertical: 14, alignItems: 'center', marginTop: 4 }]}
              >
                <Text style={[styles.btnAddText, { fontSize: 15 }]}>
                  {popupSaving ? 'Publishing...' : 'Publish Popup Ad Banner'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Uploaded Popup Ad Banners ({popupBanners.length})</Text>
            {popupBanners.map((pb) => (
              <View key={pb.id} style={styles.bannerItemCard}>
                <Image
                  source={{ uri: pb.image_url }}
                  style={{ width: '100%', height: 220, borderRadius: 12, backgroundColor: '#f1f5f9' }}
                  resizeMode="contain"
                />
                {!!pb.cta_text && (
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0f172a', marginTop: 8 }}>
                    Button: &quot;{pb.cta_text}&quot; → {pb.action_route}
                  </Text>
                )}
                <View style={[styles.cardActionsRow, { flexWrap: 'wrap', gap: 8 }]}>
                  <TouchableOpacity
                    onPress={() => handlePushPopup(pb)}
                    style={{
                      backgroundColor: '#2563eb',
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#ffffff' }}>
                      🚀 Push Now
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => togglePopupActive(pb)}
                    style={{
                      backgroundColor: pb.is_active ? '#ecfdf5' : '#fef2f2',
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: pb.is_active ? '#a7f3d0' : '#fecaca',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: pb.is_active ? '#059669' : '#dc2626' }}>
                      {pb.is_active ? '● Active (Tap to Inactive)' : '● Inactive (Tap to Active)'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDeletePopup(pb.id)} style={styles.btnDelete}>
                    <Text style={styles.btnDeleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {bannerTab === 'promo' && (
          <>

        {!!message && (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{message}</Text>
          </View>
        )}
        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* CREATE BANNER FORM */}
        {creating && (
          <View style={styles.formCard}>
            <Text style={styles.formCardTitle}>Create Professional Banner</Text>

            {/* Template Selector */}
            <Text style={styles.fieldLabel}>1. Select Color Theme Template</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateScroll}>
              {BANNER_TEMPLATES.map((tmpl) => {
                const isSelected = tmpl.id === selectedTemplate.id;
                return (
                  <TouchableOpacity
                    key={tmpl.id}
                    onPress={() => setSelectedTemplate(tmpl)}
                    style={[styles.templatePill, isSelected && styles.templatePillActive]}
                  >
                    <LinearGradient
                      colors={[tmpl.bgStart, tmpl.bgEnd]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.templateGradient}
                    />
                    <Text style={styles.templateName}>{tmpl.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Target Exam */}
            <Text style={styles.fieldLabel}>2. Target Exam Screen</Text>
            <View style={styles.examPickerRow}>
              {['global', 'puc', 'kcet', 'neet', 'agri'].map((ex) => (
                <TouchableOpacity
                  key={ex}
                  onPress={() => setExam(ex)}
                  style={[styles.examChoice, exam === ex && styles.examChoiceActive]}
                >
                  <Text style={[styles.examChoiceText, exam === ex && styles.examChoiceTextActive]}>
                    {ex.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Text Inputs */}
            <Text style={styles.fieldLabel}>3. Title & Heading</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Dream Big..."
              value={title}
              onChangeText={setTitle}
              placeholderTextColor="#94a3b8"
            />

            <Text style={styles.fieldLabel}>4. Highlighted Golden Text</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Prepare Smart!"
              value={highlightText}
              onChangeText={setHighlightText}
              placeholderTextColor="#94a3b8"
            />

            <Text style={styles.fieldLabel}>5. Subtitle</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Your Complete Exam Preparation Partner"
              value={subtitle}
              onChangeText={setSubtitle}
              placeholderTextColor="#94a3b8"
            />

            <Text style={styles.fieldLabel}>6. Button Text</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Explore Now >"
              placeholderTextColor="#94a3b8"
              value={buttonText}
              onChangeText={setButtonText}
            />

            <Text style={styles.fieldLabel}>6b. Navigation Route (Select Exam & Destination Page)</Text>
            <View style={{ gap: 8, marginBottom: 12 }}>
              <TouchableOpacity
                style={styles.dropdownTrigger}
                onPress={() => {
                  setExamDropdownOpen(!examDropdownOpen);
                  setPageDropdownOpen(false);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.dropdownTriggerText}>
                  Exam: {ROUTE_EXAM_OPTIONS.find((o) => o.id === routeExam)?.label || 'All Exams'}
                </Text>
                <Text style={styles.dropdownArrow}>{examDropdownOpen ? '▲' : '▼'}</Text>
              </TouchableOpacity>

              {examDropdownOpen && (
                <View style={styles.dropdownMenu}>
                  {ROUTE_EXAM_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.dropdownItem, routeExam === opt.id && styles.dropdownItemActive]}
                      onPress={() => {
                        setRouteExam(opt.id);
                        const firstRoute = ROUTES_BY_EXAM[opt.id]?.[0]?.route || '/student/dashboard';
                        setActionRoute(firstRoute);
                        setExamDropdownOpen(false);
                      }}
                    >
                      <Text style={[styles.dropdownItemText, routeExam === opt.id && styles.dropdownItemTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <TouchableOpacity
                style={styles.dropdownTrigger}
                onPress={() => {
                  setPageDropdownOpen(!pageDropdownOpen);
                  setExamDropdownOpen(false);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.dropdownTriggerText}>
                  Page: {(ROUTES_BY_EXAM[routeExam] || []).find((r) => r.route === actionRoute)?.label || actionRoute}
                </Text>
                <Text style={styles.dropdownArrow}>{pageDropdownOpen ? '▲' : '▼'}</Text>
              </TouchableOpacity>

              {pageDropdownOpen && (
                <View style={styles.dropdownMenu}>
                  {(ROUTES_BY_EXAM[routeExam] || []).map((opt) => (
                    <TouchableOpacity
                      key={opt.route}
                      style={[styles.dropdownItem, actionRoute === opt.route && styles.dropdownItemActive]}
                      onPress={() => {
                        setActionRoute(opt.route);
                        setPageDropdownOpen(false);
                      }}
                    >
                      <Text style={[styles.dropdownItemText, actionRoute === opt.route && styles.dropdownItemTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <View style={styles.routePreviewPill}>
                <Text style={styles.routePreviewText}>Target Route: {actionRoute}</Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>7. Student Image URL (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="https://..."
              value={imageUrl}
              onChangeText={setImageUrl}
              placeholderTextColor="#94a3b8"
            />

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Active Status</Text>
              <Switch value={isActive} onValueChange={setIsActive} trackColor={{ true: '#10b981' }} />
            </View>

            {/* LIVE PREVIEW */}
            <Text style={[styles.fieldLabel, { marginTop: 8 }]}>Live Banner Preview:</Text>
            <LinearGradient
              colors={[selectedTemplate.bgStart, selectedTemplate.bgEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.previewBanner}
            >
              <View style={{ flex: 1.2, gap: 6 }}>
                <Text style={styles.previewTitle}>
                  {title || 'Dream Big...'}{' '}
                  <Text style={{ color: '#facc15', fontStyle: 'italic' }}>
                    {highlightText || 'Prepare Smart!'}
                  </Text>
                </Text>
                <Text style={styles.previewSub}>
                  {subtitle || 'Your Complete Exam Preparation Partner'}
                </Text>
                <View style={styles.previewBtn}>
                  <Text style={styles.previewBtnText}>{buttonText || 'Start Learning >'}</Text>
                </View>
              </View>
              <View style={{ flex: 0.8, alignItems: 'center' }}>
                <Image
                  source={{
                    uri: imageUrl || 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=400&auto=format&fit=crop&q=80',
                  }}
                  style={styles.previewImg}
                />
              </View>
            </LinearGradient>

            <TouchableOpacity
              style={styles.btnSubmit}
              onPress={handleCreateBanner}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.btnSubmitText}>Publish Banner</Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* EXISTING BANNERS LIST */}
        <Text style={styles.sectionTitle}>Existing Banners ({banners.length})</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#059669" style={{ marginVertical: 20 }} />
        ) : banners.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No banners found</Text>
            <Text style={styles.emptySub}>Create your first banner using the templates above!</Text>
          </View>
        ) : (
          banners.map((b) => (
            <View key={b.id} style={styles.bannerItemCard}>
              <LinearGradient
                colors={[b.bg_gradient_start || '#07162c', b.bg_gradient_end || '#059669']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.cardPreview}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    {b.title} <Text style={{ color: '#facc15' }}>{b.highlight_text}</Text>
                  </Text>
                  <Text style={styles.cardSub}>{b.subtitle}</Text>
                  <Text style={styles.cardTag}>Target: {String(b.exam || 'global').toUpperCase()}</Text>
                </View>
              </LinearGradient>

              <View style={styles.cardActionsRow}>
                <Text style={[styles.statusBadge, { color: b.is_active ? '#16a34a' : '#dc2626' }]}>
                  {b.is_active ? '● Active' : '● Inactive'}
                </Text>
                <TouchableOpacity onPress={() => handleDeleteBanner(b.id)} style={styles.btnDelete}>
                  <Text style={styles.btnDeleteText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0' },
  backBtnText: { color: '#0f172a', fontWeight: '700', fontSize: 13 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  btnAdd: { backgroundColor: '#059669', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10 },
  btnAddText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  successBox: { backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0', padding: 12, borderRadius: 12 },
  successText: { color: '#166534', fontWeight: '600', fontSize: 13 },
  errorBox: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', padding: 12, borderRadius: 12 },
  errorText: { color: '#b91c1c', fontWeight: '600', fontSize: 13 },

  formCard: { backgroundColor: '#ffffff', borderRadius: 18, padding: 18, borderWidth: 1, borderColor: '#e2e8f0', gap: 12 },
  formCardTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 },
  templateScroll: { gap: 10, paddingVertical: 4 },
  templatePill: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, paddingRight: 14, borderRadius: 14, backgroundColor: '#f8fafc', borderWidth: 2, borderColor: '#e2e8f0' },
  templatePillActive: { borderColor: '#059669', backgroundColor: '#ecfdf5' },
  templateGradient: { width: 22, height: 22, borderRadius: 11 },
  templateName: { fontSize: 12, fontWeight: '700', color: '#0f172a' },

  examPickerRow: { flexDirection: 'row', gap: 8 },
  examChoice: { flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  examChoiceActive: { backgroundColor: '#059669', borderColor: '#059669' },
  examChoiceText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  examChoiceTextActive: { color: '#ffffff' },

  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#0f172a', backgroundColor: '#f8fafc' },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#f8fafc',
  },
  dropdownTriggerText: { fontSize: 13.5, fontWeight: '700', color: '#0f172a' },
  dropdownArrow: { fontSize: 11, color: '#64748b' },
  dropdownMenu: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  dropdownItem: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  dropdownItemActive: { backgroundColor: '#ecfdf5' },
  dropdownItemText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  dropdownItemTextActive: { color: '#059669', fontWeight: '800' },
  routePreviewPill: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  routePreviewText: { fontSize: 11.5, fontWeight: '700', color: '#1d4ed8' },
  rowTwoCol: { flexDirection: 'row', gap: 10 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  switchLabel: { fontSize: 14, fontWeight: '600', color: '#0f172a' },

  previewBanner: { borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center' },
  previewTitle: { fontSize: 16, fontWeight: '900', color: '#ffffff', lineHeight: 22 },
  previewSub: { fontSize: 11, color: '#e2e8f0', marginTop: 2 },
  previewBtn: { alignSelf: 'flex-start', backgroundColor: '#facc15', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, marginTop: 6 },
  previewBtnText: { color: '#0f172a', fontWeight: '800', fontSize: 11 },
  previewImg: { width: 85, height: 100, borderRadius: 12 },

  btnSubmit: { backgroundColor: '#059669', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 6 },
  btnSubmitText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },

  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginTop: 8 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  emptySub: { fontSize: 13, color: '#64748b', marginTop: 4 },

  bannerItemCard: { backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden' },
  cardPreview: { padding: 16 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#ffffff' },
  cardSub: { fontSize: 12, color: '#e2e8f0', marginTop: 2 },
  cardTag: { fontSize: 11, fontWeight: '700', color: '#facc15', marginTop: 8 },
  cardActionsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, backgroundColor: '#ffffff' },
  statusBadge: { fontSize: 13, fontWeight: '700' },
  btnDelete: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#fef2f2' },
  btnDeleteText: { color: '#dc2626', fontWeight: '700', fontSize: 12 },
});
