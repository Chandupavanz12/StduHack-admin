import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { useAuth } from '../contexts/AuthContext.jsx';

export default function AdminOtpLoginScreen() {
  const { requestStudentLoginOtp, loginStudentWithOtp } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resendLeftSec, setResendLeftSec] = useState(0);

  useEffect(() => {
    if (!resendLeftSec) return;
    const t = setInterval(() => {
      setResendLeftSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [resendLeftSec]);

  const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

  async function handleSendOtp() {
    setMessage('');
    setIsError(false);
    const e = String(email || '').trim();
    if (!e) {
      setMessage('Please enter your registered admin email address');
      setIsError(true);
      return;
    }
    if (!isValidEmail(e)) {
      setMessage('Please enter a valid email address');
      setIsError(true);
      return;
    }

    try {
      setBusy(true);
      const res = await requestStudentLoginOtp({ email: e });
      setMessage(res?.message || 'Login OTP sent to your registered admin email!');
      setIsError(false);
      setResendLeftSec(30);
    } catch (err) {
      setMessage(err?.message || 'Failed to send OTP. Please try again.');
      setIsError(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyLogin() {
    setMessage('');
    setIsError(false);
    const e = String(email || '').trim();
    if (!e) {
      setMessage('Please enter your registered admin email');
      setIsError(true);
      return;
    }
    if (!otp.trim()) {
      setMessage('Please enter the 6-digit OTP code');
      setIsError(true);
      return;
    }

    try {
      setBusy(true);
      const res = await loginStudentWithOtp({ email: e, otp: otp.trim() });
      if (res?.user?.role === 'admin') {
        router.replace('/admin/dashboard');
        return;
      }
      setMessage('Access denied. Admin account required.');
      setIsError(true);
    } catch (err) {
      setMessage(err?.message || 'Login failed. Invalid or expired OTP.');
      setIsError(true);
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
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <View style={styles.brandBadge}>
                    <Text style={styles.brandBadgeEmoji}>⚡</Text>
                    <Text style={styles.brandBadgeText}>ADMIN OTP LOGIN</Text>
                  </View>
                  <Text style={styles.title}>Login with OTP</Text>
                  <Text style={styles.subtitle}>Quick passwordless sign-in to Admin Console</Text>
                </View>
              </View>

              <View style={styles.form}>
                <View style={styles.formGroup}>
                  <Text style={styles.label}>Admin Email Address</Text>
                  <View style={styles.inputWrapper}>
                    <Text style={styles.inputIcon}>✉️</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter registered admin email"
                      placeholderTextColor="#94a3b8"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>
                </View>

                <TouchableOpacity
                  onPress={handleSendOtp}
                  disabled={busy || resendLeftSec > 0}
                  activeOpacity={0.8}
                  style={[styles.otpBtn, (busy || resendLeftSec > 0) && { opacity: 0.6 }]}
                >
                  <Text style={styles.otpBtnText}>
                    {resendLeftSec > 0 ? `Resend OTP in ${resendLeftSec}s` : 'Send 6-Digit OTP'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.formGroup}>
                  <Text style={styles.label}>Enter OTP Code</Text>
                  <View style={styles.inputWrapper}>
                    <Text style={styles.inputIcon}>🔑</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter 6-digit OTP"
                      placeholderTextColor="#94a3b8"
                      value={otp}
                      onChangeText={setOtp}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                  </View>
                </View>

                {!!message && (
                  <View style={[styles.msgBox, isError ? styles.msgError : styles.msgSuccess]}>
                    <Text style={[styles.msgText, isError ? styles.msgTextError : styles.msgTextSuccess]}>
                      {message}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  onPress={handleVerifyLogin}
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
                      <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                      <Text style={styles.submitBtnText}>Verify & Open Admin Console ➔</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => router.replace('/login')} style={{ alignItems: 'center', marginTop: 6 }}>
                  <Text style={styles.backLink}>← Back to Password Login</Text>
                </TouchableOpacity>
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
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContainer: { flexGrow: 1, justifyContent: 'space-between', padding: 16, paddingBottom: 24 },
  centerWrapper: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 12 },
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
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardHeaderLeft: { flex: 1, gap: 4 },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    gap: 4,
    marginBottom: 4,
  },
  brandBadgeEmoji: { fontSize: 12 },
  brandBadgeText: { fontSize: 10.5, fontWeight: '900', color: '#047857', letterSpacing: 0.5 },
  title: { fontSize: 24, fontWeight: '900', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b' },
  form: { gap: 14 },
  formGroup: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155' },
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
  otpBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  otpBtnText: { fontSize: 13.5, fontWeight: '800', color: '#1d4ed8' },
  msgBox: { borderRadius: 12, padding: 10, borderWidth: 1 },
  msgError: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  msgSuccess: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  msgText: { fontSize: 13, fontWeight: '600' },
  msgTextError: { color: '#b91c1c' },
  msgTextSuccess: { color: '#15803d' },
  submitBtnWrapper: { borderRadius: 14, overflow: 'hidden', marginTop: 4 },
  submitBtn: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  backLink: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
});
