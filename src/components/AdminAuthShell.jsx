import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AdminAuthShell({
  heroLead = 'Admin',
  heroAccent = 'Login',
  heroTagline = 'Manage. Monitor. Grow.',
  titleLead = 'Welcome',
  titleAccent = 'Back!',
  subtitle = 'Sign in to access admin dashboard',
  badgeIcon = 'person',
  children,
}) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Hero Section */}
          <LinearGradient
            colors={['#ffffff', '#ecfdf5', '#065f46']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroWrap}
          >
            {/* Brand + Partner Row */}
            <View style={styles.brandRow}>
              <View style={styles.logoGroup}>
                <Image
                  source={require('../../assets/images/studyhack-emblem.png')}
                  style={styles.logoImg}
                  resizeMode="contain"
                />
                <View>
                  <Text style={styles.brandTitle}>
                    Study<Text style={styles.brandTitleGreen}>Hack</Text>
                  </Text>
                  <Text style={styles.brandTagline}>Learn Smart. Score Higher.</Text>
                  <View style={styles.brandUnderline} />
                </View>
              </View>

              <View style={styles.partnerBox}>
                <Text style={styles.partnerText}>Your{'\n'}Exam Success{'\n'}Partner!</Text>
                <View style={styles.goldAccentBar} />
              </View>
            </View>

            {/* Admin Title + Analytics Illustration Row */}
            <View style={styles.heroBodyRow}>
              <View style={styles.heroLeft}>
                <Text style={styles.heroMainTitle}>
                  {heroLead}
                  {'\n'}
                  <Text style={styles.heroMainAccent}>{heroAccent}</Text>
                </Text>
                <Text style={styles.heroTagline}>{heroTagline}</Text>
                <View style={styles.heroTaglineBar} />
              </View>

              {/* Native Analytics + Security Shield Graphic */}
              <View style={styles.heroRight}>
                <LinearGradient
                  colors={['rgba(16,185,129,0.28)', 'rgba(6,78,59,0.72)']}
                  style={styles.analyticsPanel}
                >
                  <View style={styles.analyticsIcons}>
                    <Ionicons name="people" size={16} color="#d1fae5" />
                    <Ionicons name="stats-chart" size={20} color="#ffffff" />
                    <Ionicons name="settings-sharp" size={16} color="#d1fae5" />
                  </View>
                  <View style={styles.laptopRow}>
                    <View style={styles.laptopBadge}>
                      <Ionicons name="laptop-outline" size={26} color="#ffffff" />
                    </View>
                    <LinearGradient
                      colors={['#10b981', '#047857']}
                      style={styles.securityShield}
                    >
                      <Ionicons name="lock-closed" size={16} color="#ffffff" />
                    </LinearGradient>
                  </View>
                </LinearGradient>
              </View>
            </View>
          </LinearGradient>

          {/* Overlapping White Auth Card */}
          <View style={styles.cardOuter}>
            <View style={styles.card}>
              {/* Top Center Green Shield Badge */}
              <View style={styles.badgeDividerRow}>
                <View style={styles.thinRule} />
                <LinearGradient
                  colors={['#10b981', '#047857']}
                  style={styles.shieldBadge}
                >
                  <Ionicons name={badgeIcon} size={22} color="#ffffff" />
                </LinearGradient>
                <View style={styles.thinRule} />
              </View>

              <Text style={styles.cardTitle}>
                {titleLead} <Text style={styles.cardTitleGreen}>{titleAccent}</Text>
              </Text>
              <Text style={styles.cardSubtitle}>{subtitle}</Text>

              <View style={styles.cardBody}>{children}</View>

              {/* Bottom Admin Panel Stamp */}
              <View style={styles.adminStampWrap}>
                <View style={styles.stampRuleRow}>
                  <View style={styles.thinRule} />
                  <LinearGradient colors={['#10b981', '#047857']} style={styles.miniShield}>
                    <Ionicons name="star" size={11} color="#ffffff" />
                  </LinearGradient>
                  <View style={styles.thinRule} />
                </View>
                <Text style={styles.adminStampText}>StudyHack Admin Panel</Text>
              </View>
            </View>
          </View>

          {/* Emerald Wave Footer */}
          <LinearGradient
            colors={['#10b981', '#065f46', '#042f2e']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.waveFooter}
          >
            <Ionicons name="school-outline" size={22} color="rgba(255,255,255,0.28)" />
            <Text style={styles.footerMotto}>Secure Admin Console</Text>
            <Ionicons name="library-outline" size={22} color="rgba(255,255,255,0.28)" />
          </LinearGradient>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ecfdf5',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    backgroundColor: '#ecfdf5',
  },
  heroWrap: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 34,
  },
  brandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  logoGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  logoImg: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.4,
  },
  brandTitleGreen: {
    color: '#059669',
  },
  brandTagline: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
  },
  brandUnderline: {
    height: 2.5,
    width: 72,
    backgroundColor: '#10b981',
    borderRadius: 2,
    marginTop: 2,
  },
  partnerBox: {
    alignItems: 'flex-end',
    transform: [{ rotate: '-3deg' }],
    paddingTop: 2,
  },
  partnerText: {
    fontSize: 11,
    fontWeight: '800',
    fontStyle: 'italic',
    color: '#ffffff',
    textAlign: 'center',
    lineHeight: 14,
  },
  goldAccentBar: {
    height: 2.5,
    width: 58,
    backgroundColor: '#facc15',
    borderRadius: 2,
    marginTop: 3,
    alignSelf: 'center',
  },
  heroBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 12,
  },
  heroLeft: {
    flex: 1.05,
  },
  heroMainTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0f172a',
    lineHeight: 32,
    letterSpacing: -0.5,
  },
  heroMainAccent: {
    color: '#047857',
  },
  heroTagline: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1e293b',
    marginTop: 6,
  },
  heroTaglineBar: {
    height: 2.5,
    width: 82,
    backgroundColor: '#10b981',
    borderRadius: 2,
    marginTop: 4,
  },
  heroRight: {
    flex: 0.95,
    alignItems: 'flex-end',
  },
  analyticsPanel: {
    width: '100%',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    gap: 10,
  },
  analyticsIcons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingVertical: 6,
  },
  laptopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  laptopBadge: {
    backgroundColor: 'rgba(15,23,42,0.45)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
  },
  securityShield: {
    width: 34,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#a7f3d0',
  },
  cardOuter: {
    marginTop: -18,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#ffffff',
    borderRadius: 30,
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 22,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#064e3b',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },
  badgeDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  thinRule: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#d1fae5',
  },
  shieldBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#059669',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  cardTitleGreen: {
    color: '#059669',
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 18,
  },
  cardBody: {
    gap: 12,
  },
  adminStampWrap: {
    marginTop: 18,
    alignItems: 'center',
    gap: 8,
  },
  stampRuleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  miniShield: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminStampText: {
    fontSize: 14,
    fontWeight: '700',
    fontStyle: 'italic',
    color: '#334155',
  },
  waveFooter: {
    marginTop: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingVertical: 16,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerMotto: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    fontStyle: 'italic',
  },
});

