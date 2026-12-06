import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AdminAuthShell from '../components/AdminAuthShell.jsx';
import { API_BASE_URL } from '../config/env.js';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function LoginScreen() {
  const { loginAdmin, verifyAdminLoginOtp } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminOtp, setAdminOtp] = useState('');
  const [adminStep, setAdminStep] = useState('details'); // 'details' | 'otp'
  const [rememberMe, setRememberMe] = useState(true);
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
    <AdminAuthShell
      heroLead="Admin"
      heroAccent="Login"
      heroTagline="Manage. Monitor. Grow."
      titleLead={adminStep === 'otp' ? 'Verify' : 'Welcome'}
      titleAccent={adminStep === 'otp' ? 'OTP!' : 'Back!'}
      subtitle={
        adminStep === 'otp'
          ? 'Check your admin email for the 6-digit verification code'
          : 'Sign in to access admin dashboard'
      }
      badgeIcon={adminStep === 'otp' ? 'key' : 'person'}
    >
      {adminStep === 'otp' ? (
        <View style={styles.pillInputWrap}>
          <Ionicons name="key-outline" size={20} color="#065f46" style={styles.leftIcon} />
          <TextInput
            style={[styles.pillInput, styles.otpInput]}
            placeholder="Enter 6-digit OTP"
            placeholderTextColor="#94a3b8"
            value={adminOtp}
            onChangeText={setAdminOtp}
            keyboardType="number-pad"
            maxLength={6}
          />
        </View>
      ) : (
        <>
          {/* Admin Username Pill Input */}
          <View style={styles.pillInputWrap}>
            <Ionicons name="person" size={19} color="#065f46" style={styles.leftIcon} />
            <TextInput
              style={styles.pillInput}
              placeholder="Admin Username"
              placeholderTextColor="#94a3b8"
              value={email}
              onChangeText={setEmail}
              onFocus={handleInputFocus}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          {/* Password Pill Input */}
          <View style={styles.pillInputWrap}>
            <Ionicons name="lock-closed" size={19} color="#065f46" style={styles.leftIcon} />
            <TextInput
              style={styles.pillInput}
              placeholder="Password"
              placeholderTextColor="#94a3b8"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity
              onPress={() => setShowPassword((v) => !v)}
              activeOpacity={0.7}
              style={styles.eyeBtn}
            >
              <Ionicons
                name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                size={20}
                color="#475569"
              />
            </TouchableOpacity>
          </View>

          {/* Remember Me + Forgot Password */}
          <View style={styles.optionsRow}>
            <TouchableOpacity
              style={styles.rememberRow}
              onPress={() => setRememberMe((v) => !v)}
              activeOpacity={0.75}
            >
              <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
                {rememberMe && <Ionicons name="checkmark" size={13} color="#ffffff" />}
              </View>
              <Text style={styles.rememberText}>Remember Me</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.push('/forgot-password')} activeOpacity={0.7}>
              <Text style={styles.forgotText}>Forgot Password?</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {!!error && (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={18} color="#b91c1c" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Primary Emerald Login Button */}
      <TouchableOpacity onPress={onSubmit} disabled={busy} activeOpacity={0.88}>
        <LinearGradient
          colors={['#059669', '#065f46']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.loginBtn}
        >
          {busy ? (
            <View style={styles.busyRow}>
              <ActivityIndicator color="#ffffff" size="small" />
              <Text style={styles.loginBtnText}>Please wait...</Text>
            </View>
          ) : (
            <View style={styles.busyRow}>
              <Ionicons name="log-in-outline" size={20} color="#ffffff" />
              <Text style={styles.loginBtnText}>
                {adminStep === 'details' ? 'Login' : 'Verify & Open Dashboard'}
              </Text>
            </View>
          )}
        </LinearGradient>
      </TouchableOpacity>

      {adminStep === 'details' ? (
        <TouchableOpacity
          style={styles.otpLinkBtn}
          onPress={() => router.push('/otp-login')}
          activeOpacity={0.75}
        >
          <Ionicons name="flash" size={15} color="#059669" />
          <Text style={styles.otpLinkText}>Login with OTP</Text>
        </TouchableOpacity>
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
          <TouchableOpacity
            onPress={() => {
              setAdminStep('details');
              setAdminOtp('');
              setError('');
            }}
            style={styles.otpLinkBtn}
            activeOpacity={0.75}
          >
            <Ionicons name="arrow-back" size={15} color="#059669" />
            <Text style={styles.otpLinkText}>Back to Password</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={async () => {
              if (busy) return;
              setError('');
              setBusy(true);
              try {
                await loginAdmin({ email, password });
              } catch (err) {
                setError(err?.message || 'Failed to resend OTP');
              } finally {
                setBusy(false);
              }
            }}
            style={styles.otpLinkBtn}
            activeOpacity={0.75}
          >
            <Ionicons name="refresh" size={15} color="#059669" />
            <Text style={styles.otpLinkText}>Resend OTP</Text>
          </TouchableOpacity>
        </View>
      )}
    </AdminAuthShell>
  );
}

const styles = StyleSheet.create({
  pillInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 28,
    height: 52,
    paddingHorizontal: 16,
  },
  leftIcon: {
    marginRight: 10,
  },
  pillInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
    height: '100%',
  },
  otpInput: {
    letterSpacing: 3,
    fontWeight: '800',
  },
  eyeBtn: {
    padding: 6,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginTop: 2,
    marginBottom: 4,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  checkboxActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  rememberText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 14,
    padding: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#b91c1c',
  },
  loginBtn: {
    height: 52,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#065f46',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  busyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loginBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  otpLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  otpLinkText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#059669',
  },
});
