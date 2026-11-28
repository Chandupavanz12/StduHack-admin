import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PublicFooter from '../components/PublicFooter.jsx';
import PublicHeader from '../components/PublicHeader.jsx';
import { API_BASE_URL } from '../config/env.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function LoginScreen() {
  const { loginAdmin, verifyAdminLoginOtp } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminOtp, setAdminOtp] = useState('');
  const [adminStep, setAdminStep] = useState('details'); // 'details' | 'otp'
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const lastWarmRef = useRef(0);
  const warmServer = (force = false) => {
    const now = Date.now();
    if (!force && now - lastWarmRef.current < 20000) return;
    lastWarmRef.current = now;
    fetch(`${API_BASE_URL}/api/ping`).catch(() => {});
  };

  useEffect(() => {
    warmServer(true);
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') warmServer(true);
    });
    return () => sub.remove();
  }, []);

  const handleInputFocus = () => {
    warmServer(false);
  };

  async function onSubmit() {
    setError('');
    setBusy(true);

    try {
      if (adminStep === 'details') {
        const data = await loginAdmin({ email, password });
        if (data.requiresOtp) {
          setAdminStep('otp');
        } else if (data.user?.role === 'admin') {
          router.replace('/admin/dashboard');
        }
      } else {
        const data = await verifyAdminLoginOtp({ email, otp: adminOtp });
        if (data.user?.role === 'admin') {
          router.replace('/admin/dashboard');
        }
      }
    } catch (err) {
      setError(err?.message || 'Admin login failed. Please check your credentials.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <PublicHeader />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.centerWrapper}>
            {/* Main Auth Card */}
            <View style={styles.card}>
              {/* Header inside Card */}
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <View style={styles.brandBadge}>
                    <Text style={styles.brandBadgeEmoji}>🛡️</Text>
                    <Text style={styles.brandBadgeText}>STUDYHACK ADMIN</Text>
                  </View>
                  <Text style={styles.title}>Admin Console</Text>
                  <Text style={styles.subtitle}>Sign in to manage students, content, tests & plans</Text>
                </View>
                <View style={styles.badgeSuccess}>
                  <Text style={styles.badgeSuccessText}>🔒 SECURE</Text>
                </View>
              </View>

              {/* Form Section */}
              <View style={styles.form}>
                {adminStep === 'otp' ? (
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Admin Verification Code</Text>
                    <Text style={styles.sentText}>Check your admin email for the 6-digit OTP</Text>
                    <View style={styles.inputWrapper}>
                      <Text style={styles.inputIcon}>🔑</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Enter 6-digit OTP"
                        placeholderTextColor="#94a3b8"
                        value={adminOtp}
                        onChangeText={setAdminOtp}
                        keyboardType="number-pad"
                        maxLength={6}
                      />
                    </View>
                  </View>
                ) : (
                  <>
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Admin Username or Email</Text>
                      <View style={styles.inputWrapper}>
                        <Text style={styles.inputIcon}>👤</Text>
                        <TextInput
                          style={styles.input}
                          placeholder="Enter admin username or email"
                          placeholderTextColor="#94a3b8"
                          value={email}
                          onChangeText={setEmail}
                          onFocus={handleInputFocus}
                          autoCapitalize="none"
                          keyboardType="email-address"
                        />
                      </View>
                    </View>

                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Password</Text>
                      <View style={styles.inputWrapper}>
                        <Text style={styles.inputIcon}>🔒</Text>
                        <TextInput
                          style={[styles.input, { paddingRight: 64 }]}
                          placeholder="Enter admin password"
                          placeholderTextColor="#94a3b8"
                          value={password}
                          onChangeText={setPassword}
                          secureTextEntry={!showPassword}
                        />
                        <TouchableOpacity
                          style={styles.showBtn}
                          onPress={() => setShowPassword((v) => !v)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.showBtnText}>{showPassword ? 'Hide' : 'Show'}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.linksRow}>
                      <TouchableOpacity onPress={() => router.push('/forgot-password')} activeOpacity={0.7}>
                        <Text style={styles.linkText}>Forgot password?</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => router.push('/otp-login')} activeOpacity={0.7}>
                        <Text style={styles.linkTextEmerald}>Login with OTP ⚡</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}

                {/* Error Box */}
                {!!error && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorIcon}>⚠️</Text>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                {/* Submit Button */}
                <TouchableOpacity
                  onPress={onSubmit}
                  disabled={busy}
                  activeOpacity={0.85}
                  style={styles.submitBtnWrapper}
                >
                  <LinearGradient
                    colors={['#10b981', '#2563eb']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.submitBtn}
                  >
                    {busy ? (
                      <View style={styles.busyRow}>
                        <ActivityIndicator color="#ffffff" size="small" />
                        <Text style={styles.submitBtnText}>Please wait...</Text>
                      </View>
                    ) : (
                      <Text style={styles.submitBtnText}>
                        {adminStep === 'details'
                          ? 'Login to Admin Console ➔'
                          : 'Verify & Open Admin Dashboard ➔'}
                      </Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {adminStep === 'otp' && (
                  <TouchableOpacity onPress={() => setAdminStep('details')} style={{ alignItems: 'center', marginTop: 6 }}>
                    <Text style={styles.linkText}>← Back to credentials</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>

          <PublicFooter />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'space-between',
    padding: 16,
    paddingBottom: 24,
  },
  centerWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    gap: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardHeaderLeft: {
    flex: 1,
    gap: 4,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#eef2ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 4,
    marginBottom: 4,
  },
  brandBadgeEmoji: { fontSize: 12 },
  brandBadgeText: { fontSize: 10.5, fontWeight: '900', color: '#4338ca', letterSpacing: 0.5 },
  title: { fontSize: 24, fontWeight: '900', color: '#0f172a', letterSpacing: -0.4 },
  subtitle: { fontSize: 13, color: '#64748b', lineHeight: 18 },
  badgeSuccess: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeSuccessText: { fontSize: 10, fontWeight: '800', color: '#047857' },
  form: { gap: 14 },
  formGroup: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155' },
  sentText: { fontSize: 12, color: '#059669', fontWeight: '600' },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  inputIcon: { fontSize: 16, marginRight: 8 },
  input: { flex: 1, paddingVertical: 12, fontSize: 14.5, color: '#0f172a' },
  showBtn: { position: 'absolute', right: 12, paddingVertical: 6, paddingHorizontal: 8 },
  showBtnText: { fontSize: 12, fontWeight: '800', color: '#2563eb' },
  linksRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkText: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
  linkTextEmerald: { fontSize: 13, fontWeight: '800', color: '#059669' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  errorIcon: { fontSize: 15 },
  errorText: { flex: 1, fontSize: 13, color: '#b91c1c', fontWeight: '600' },
  submitBtnWrapper: { borderRadius: 14, overflow: 'hidden', marginTop: 4 },
  submitBtn: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
});

