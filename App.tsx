import { createContext, useContext, useCallback, useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Dimensions,
  StyleSheet,
  Platform,
  useWindowDimensions,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as Linking from 'expo-linking';
import * as Device from 'expo-device';
import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan';
import {
  findUpcomingHijriDate,
  formatGregorianDate,
  formatHijriDate,
  getRamadanCycle,
  getHijriEventDates,
  IslamicCalendarLocale,
  localeForCalendar,
  daysBetween,
} from './src/islamicCalendar';
import {
  assessIngredients,
  lookupBarcode,
  searchProducts,
  ProductResult,
  ProductSearchItem,
} from './src/openFoodFacts';
import {
  getProducts,
  getSubmissions,
  getWebsiteSettings,
  saveProducts,
  saveSubmissions,
  saveWebsiteSettings,
  ManagedProduct,
  ProductSubmission,
  WebsiteSettings,
  ProductStatus,
  WatchlistItem,
  ScanHistoryItem,
  ShoppingItem,
  AllergySettings,
  getWatchlist,
  saveWatchlist,
  getScanHistory,
  saveScanHistory,
  getShoppingList,
  saveShoppingList,
  getAllergySettings,
  saveAllergySettings,
  getOfflineCache,
  saveOfflineCache,
  getAppearancePreferences,
  saveAppearancePreferences,
  getAdminActivity,
  saveAdminActivity,
  getDatabaseMetadata,
  saveDatabaseMetadata,
  clearPersonalHistory,
  exportPersonalData,
  clearScanHistory,
  AdminActivity,
  GlobalDatabaseMetadata,
  AppTheme,
  AppLanguage,
} from './src/storage';
import { applyLanguageDirection, translate } from './src/i18n';

type Tab = 'landing' | 'search' | 'home' | 'scan' | 'compare' | 'watchlist' | 'submit' | 'admin' | 'settings';
const { width: screenWidth } = Dimensions.get('window');
const compactLayout = screenWidth < 380;
const contentPadding = compactLayout ? 14 : 20;

const colors = {
  background: '#090D18',
  surface: '#171B28',
  surfaceAlt: '#202533',
  line: '#303647',
  gold: '#FFD44D',
  goldDark: '#4A3822',
  text: '#F7F8FC',
  muted: '#A9AABD',
  green: '#2EC4A6',
  orange: '#F2A65A',
};

const statusConfig = {
  certified: { label: 'Certified Halal', color: '#2EC4A6', symbol: '✓' },
  halal: { label: 'Halal', color: colors.gold, symbol: '✓' },
  haram: { label: 'Haram', color: '#FF7A86', symbol: '×' },
  doubtful: { label: 'Doubtful', color: colors.orange, symbol: '?' },
  unknown: { label: 'Unknown', color: '#AEB2C1', symbol: '?' },
  not_found: { label: 'Not found', color: '#AEB2C1', symbol: '?' },
  network_error: { label: 'Network error', color: '#FF7A86', symbol: '!' },
  review: { label: 'Needs review', color: colors.orange, symbol: '?' },
};

const AppearanceContext = createContext<{
  theme: AppTheme;
  language: AppLanguage;
}>({ theme: 'dark', language: 'en' });

function useAppearance() {
  return useContext(AppearanceContext);
}

function TopBar({ title }: { title?: string }) {
  const { theme } = useAppearance();
  const lightTheme = theme === 'light';
  return (
    <View style={[styles.topBar, lightTheme && styles.topBarLight]}>
      <View style={styles.statusLeft}>
        <View style={[styles.profileDot, lightTheme && styles.profileDotLight]}>
          <Ionicons name="person" size={12} color={lightTheme ? '#607080' : colors.text} />
        </View>
      </View>
      {title ? <Text style={[styles.topTitle, lightTheme && styles.topTitleLight]}>{title}</Text> : <View />}
      <View style={styles.statusRight}>
        <Pressable accessibilityRole="button" accessibilityLabel="Open location settings">
          <Ionicons name="navigate-circle" size={25} color={lightTheme ? '#3C78B9' : '#70A7FF'} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Notifications">
          <Ionicons name="notifications-outline" size={22} color={lightTheme ? '#1A2333' : colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

function BottomNav({
  tab,
  setTab,
  language,
  theme,
}: {
  tab: Tab;
  setTab: (tab: Tab) => void;
  language: AppLanguage;
  theme: AppTheme;
}) {
  const nativeCompact = screenWidth < 390;
  const items: { key: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'home', label: translate(language, 'home'), icon: 'home' },
    { key: 'scan', label: translate(language, 'scan'), icon: 'scan' },
    { key: 'compare', label: translate(language, 'compare'), icon: 'git-compare' },
    { key: 'watchlist', label: translate(language, 'watchlist'), icon: 'bookmark' },
    { key: 'settings', label: translate(language, 'settings'), icon: 'settings' },
  ];

  return (
    <View
      style={[
        styles.bottomNav,
        nativeCompact && styles.bottomNavCompact,
        theme === 'light' && styles.bottomNavLight,
      ]}
      accessibilityRole="tablist"
    >
      {items.map((item) => {
        const active = tab === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => setTab(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            hitSlop={6}
            style={[
              styles.navItem,
              nativeCompact && styles.navItemCompact,
              active && styles.navItemActive,
              active && theme === 'light' && styles.navItemActiveLight,
            ]}
          >
            <Ionicons
              name={item.icon}
              size={nativeCompact ? 21 : 23}
              color={active ? colors.gold : theme === 'light' ? '#66756F' : colors.text}
            />
            <Text
              style={[
                styles.navLabel,
                nativeCompact && styles.navLabelCompact,
                theme === 'light' && styles.navLabelLight,
                active && styles.navLabelActive,
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function HomeScreen() {
  const { theme, language } = useAppearance();
  const lightTheme = theme === 'light';
  const [now, setNow] = useState(() => new Date());
  const [locationName, setLocationName] = useState<string>(
    translate(language, 'defaultLocation'),
  );
  const [prayerTimes, setPrayerTimes] = useState({
    Fajr: '06:13',
    Dhuhr: '12:33',
    Asr: '14:58',
    Maghrib: '17:16',
    Isha: '18:53',
  });

  useEffect(() => {
    let cancelled = false;
    const recalculate = (latitude: number, longitude: number) => {
      if (cancelled) return;
      const coordinates = new Coordinates(latitude, longitude);
      const params = CalculationMethod.MuslimWorldLeague();
      const date = new Date();
      const times = new PrayerTimes(coordinates, date, params);
      const format = (value: Date) =>
        value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      setPrayerTimes({
        Fajr: format(times.fajr),
        Dhuhr: format(times.dhuhr),
        Asr: format(times.asr),
        Maghrib: format(times.maghrib),
        Isha: format(times.isha),
      });
    };

    const loadLocation = async () => {
      try {
        if (Platform.OS === 'web') {
          const browserNavigator = (globalThis as typeof globalThis & {
            navigator?: {
              geolocation?: {
                getCurrentPosition: (
                  success: (position: { coords: { latitude: number; longitude: number } }) => void,
                  error?: () => void,
                  options?: { enableHighAccuracy?: boolean; timeout?: number },
                ) => void;
              };
            };
          }).navigator;
          if (!browserNavigator?.geolocation) return;
          browserNavigator.geolocation.getCurrentPosition(
            (position) => {
              recalculate(position.coords.latitude, position.coords.longitude);
              setLocationName('Current location');
            },
            () => setLocationName(translate(language, 'defaultLocation')),
            { enableHighAccuracy: false, timeout: 10000 },
          );
          return;
        }

        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        let location = await Location.getLastKnownPositionAsync();
        if (!location) {
          location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
        }
        const [place] = await Location.reverseGeocodeAsync(location.coords);
        if (place?.city || place?.region) {
          setLocationName(place.city || place.region || 'Current location');
        }
        recalculate(location.coords.latitude, location.coords.longitude);
      } catch {
        setLocationName(translate(language, 'defaultLocation'));
      }
    };
    loadLocation();

    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [language]);

  const prayerEntries = [
    ['Fajr', prayerTimes.Fajr],
    ['Dhuhr', prayerTimes.Dhuhr],
    ['Asr', prayerTimes.Asr],
    ['Maghrib', prayerTimes.Maghrib],
    ['Isha', prayerTimes.Isha],
  ] as const;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const parseTime = (value: string) => {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  };
  const nextPrayer =
    prayerEntries.find(([, time]) => parseTime(time) > nowMinutes) || prayerEntries[0];
  const calendarLocale = language as IslamicCalendarLocale;
  const ramadanCycle = getRamadanCycle(now);
  const hijriEventDates = getHijriEventDates(now);
  const dateLabel = `${formatGregorianDate(now, calendarLocale)} · ${formatHijriDate(now, calendarLocale)}`;
  const ramadanStart = ramadanCycle?.ramadanStart;
  const ramadanEnd = ramadanCycle?.eidStart ? new Date(ramadanCycle.eidStart.getTime() - 86400000) : null;
  const ramadanDateLabel = ramadanStart && ramadanEnd
    ? `${ramadanStart.toLocaleDateString(localeForCalendar(calendarLocale), { day: 'numeric', month: 'short' })} - ${ramadanEnd.toLocaleDateString(localeForCalendar(calendarLocale), { day: 'numeric', month: 'short' })}`
    : formatHijriDate(now, calendarLocale);
  const ramadanCountdown = ramadanCycle?.ramadanDay
    ? `Day ${ramadanCycle.ramadanDay} of Ramadan${ramadanCycle.eidDay !== null ? ` · Eid in ${ramadanCycle.eidDay} day${ramadanCycle.eidDay === 1 ? '' : 's'}` : ''}`
    : ramadanCycle
      ? ramadanCycle.daysUntilRamadan <= 0
        ? 'Ramadan date awaiting confirmation'
        : `In ${ramadanCycle.daysUntilRamadan} day${ramadanCycle.daysUntilRamadan === 1 ? '' : 's'}`
      : 'Ramadan date unavailable';

  return (
    <ScrollView
      style={lightTheme ? styles.lightScreen : undefined}
      contentContainerStyle={styles.screenContent}
    >
      <Text style={[styles.kicker, lightTheme && styles.lightMutedText]}>
        {dateLabel}
      </Text>
      <Text style={[styles.heroGreeting, lightTheme && styles.lightText]}>{translate(language, 'assalamu')}</Text>

      <View style={[styles.homePrayerCard, lightTheme && styles.homePrayerCardLight]}>
        <View style={styles.cardTopLine}>
          <View style={styles.locationRow}>
            <Ionicons name="navigate" size={16} color={colors.gold} />
            <Text style={[styles.locationText, lightTheme && styles.lightText]}>{locationName}</Text>
          </View>
          <View style={[styles.liveBadge, lightTheme && styles.liveBadgeLight]}>
            <View style={styles.liveDot} />
            <Text style={[styles.liveText, lightTheme && styles.liveTextLight]}>{translate(language, 'live')}</Text>
          </View>
        </View>

        <View style={styles.nextPrayerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kickerGold}>{translate(language, 'nextPrayer')}</Text>
            <Text style={[styles.nextPrayerName, lightTheme && styles.lightText]}>
              {translate(language, (nextPrayer[0].toLowerCase() as 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'))}
            </Text>
            <Text style={[styles.nextPrayerTime, lightTheme && styles.lightGoldText]}>{nextPrayer[1]}</Text>
          </View>
          <View style={styles.prayerDial}>
            <View style={styles.prayerDialInner}>
              <Ionicons name="sunny" size={compactLayout ? 28 : 34} color={colors.gold} />
            </View>
          </View>
        </View>

        <View style={styles.homePrayerDivider} />
        <View style={styles.homePrayerSchedule}>
          {[
            ['Fajr', prayerTimes.Fajr, 'partly-sunny'],
            ['Dhuhr', prayerTimes.Dhuhr, 'sunny'],
            ['Asr', prayerTimes.Asr, 'sunny'],
            ['Maghrib', prayerTimes.Maghrib, 'partly-sunny'],
            ['Isha', prayerTimes.Isha, 'moon'],
          ].map(([name, time, icon]) => (
            <View
              key={name}
              style={[
                styles.homePrayerItem,
                lightTheme && styles.homePrayerItemLight,
                name === nextPrayer[0] && styles.homePrayerItemActive,
              ]}
            >
              <Ionicons
                name={icon as keyof typeof Ionicons.glyphMap}
                size={17}
                color={name === nextPrayer[0] ? colors.gold : colors.muted}
              />
              <Text style={[styles.homePrayerName, lightTheme && styles.lightMutedText, name === nextPrayer[0] && styles.homePrayerNameActive]}>
                {translate(language, (name.toLowerCase() as 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'))}
              </Text>
              <Text style={[styles.homePrayerTime, lightTheme && styles.lightText, name === nextPrayer[0] && styles.homePrayerTimeActive]}>{time}</Text>
              </View>
          ))}
        </View>
      </View>

      <View style={[styles.ramadanCard, lightTheme && styles.ramadanCardLight]}>
        <View style={styles.cardTopLine}>
          <Text style={styles.kickerGold}>{translate(language, 'upcoming')}</Text>
          <Ionicons name="moon" size={24} color={colors.gold} />
        </View>
        <Text style={[styles.cardTitle, lightTheme && styles.lightText]}>{translate(language, 'ramadan')}</Text>
        <Text style={[styles.cardDate, lightTheme && styles.lightMutedText]}>{ramadanDateLabel}</Text>
        <Text style={styles.countdown}>{ramadanCountdown}</Text>
      </View>

      {[
        ['Last 10 Nights', hijriEventDates?.lastTenStart, 9, 20],
        ['Eid ul-Fitr', hijriEventDates?.eidStart, 10, 1],
        ['First 10 Days of Dhul Hijjah', hijriEventDates?.dhulHijjahStart, 12, 1],
      ].map(([label, eventDate, month, day]) => {
        const date = eventDate as Date | null | undefined;
        const days = date ? daysBetween(now, date) : null;
        const dateLabel = date
          ? date.toLocaleDateString(localeForCalendar(calendarLocale), { day: 'numeric', month: 'short', year: 'numeric' })
          : 'Date unavailable';
        return (
        <View key={String(label)} style={[styles.eventRow, lightTheme && styles.eventRowLight]}>
          <View style={styles.eventLine} />
          <View>
            <Text style={[styles.eventTitle, lightTheme && styles.lightText]}>{String(label)}</Text>
            <Text style={[styles.eventDate, lightTheme && styles.lightMutedText]}>{dateLabel}</Text>
          </View>
          <Text style={[styles.eventDistance, lightTheme && styles.lightText]}>
            {days !== null
              ? days >= 0
                ? `In ${days} day${days === 1 ? '' : 's'}`
                : 'Started'
              : 'Pending confirmation'}
          </Text>
        </View>
        );
      })}

      <View style={styles.notice}>
        <Ionicons name="information-circle-outline" size={18} color={colors.muted} />
        <Text style={[styles.noticeText, lightTheme && styles.lightMutedText]}>{translate(language, 'calendarNotice')}</Text>
      </View>

      <View style={[styles.hadithCard, lightTheme && styles.hadithCardLight]}>
        <View style={styles.cardTopLine}>
          <Text style={styles.kickerGold}>{translate(language, 'hadith')}</Text>
          <Text style={styles.quoteMarks}>“</Text>
        </View>
        <Text style={[styles.hadithText, lightTheme && styles.lightText]}>
          The Prophet (peace be upon him) said: 'The world is the believer's prison and the disbeliever's paradise.'
        </Text>
        <Text style={[styles.hadithSource, lightTheme && styles.lightMutedText]}>Sahih Muslim</Text>
      </View>
    </ScrollView>
  );
}

function ScanScreen() {
  const { theme, language } = useAppearance();
  const lightTheme = theme === 'light';
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<ProductResult | null>(null);
  const [barcode, setBarcode] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [ingredientMode, setIngredientMode] = useState(false);
  const [error, setError] = useState('');
  const [watchlisted, setWatchlisted] = useState(false);
  const [missingSubmissionOpen, setMissingSubmissionOpen] = useState(false);
  const [missingSubmitted, setMissingSubmitted] = useState(false);
  const [missingName, setMissingName] = useState('');
  const [missingBrand, setMissingBrand] = useState('');
  const [missingIngredients, setMissingIngredients] = useState('');
  const [missingImageUrl, setMissingImageUrl] = useState('');
  const lookupSequence = useRef(0);

  useEffect(() => {
    if (!permission) requestPermission();
  }, [permission, requestPermission]);

  const lookup = useCallback(async (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    const sequence = ++lookupSequence.current;
    setScanned(true);
    setLoading(true);
    setError('');
    setProduct(null);
    try {
      const result = await lookupBarcode(clean);
      if (sequence !== lookupSequence.current) return;
      if (!result) setError('This barcode was not found in Open Food Facts.');
      else {
        setProduct(result);
        const history = await getScanHistory();
        await saveScanHistory([
          {
            barcode: result.barcode,
            name: result.name,
            brand: result.brands.join(', '),
            status: result.status,
            scannedAt: new Date().toISOString(),
          },
          ...history.filter((item) => item.barcode !== result.barcode),
        ].slice(0, 100));
        const watchlist = await getWatchlist();
        setWatchlisted(watchlist.some((item) => item.barcode === result.barcode));

        const cache = await getOfflineCache();
        await saveOfflineCache([
          {
            id: result.barcode,
            barcode: result.barcode,
            name: result.name,
            brand: result.brands.join(', '),
            ingredients: result.ingredients,
            status: result.status,
            imageUrl: result.imageUrl,
          },
          ...cache.filter((item) => item.barcode !== result.barcode),
        ].slice(0, 500));
      }
    } catch {
      if (sequence !== lookupSequence.current) return;
      setError('Could not reach Open Food Facts. Check your connection.');
    } finally {
      if (sequence !== lookupSequence.current) return;
      setLoading(false);
    }
  }, []);

  const reset = () => {
    lookupSequence.current += 1;
    setScanned(false);
    setProduct(null);
    setError('');
    setWatchlisted(false);
    setMissingSubmissionOpen(false);
    setMissingSubmitted(false);
    setMissingName('');
    setMissingBrand('');
    setMissingIngredients('');
    setMissingImageUrl('');
  };

  const submitMissingProduct = async () => {
    if (!barcode && !product?.barcode) {
      Alert.alert(translate(language, 'missingBarcode'), translate(language, 'missingBarcodeMessage'));
      return;
    }
    const submittedBarcode = product?.barcode || barcode;
    const current = await getSubmissions();
    const submission: ProductSubmission = {
      id: `${Date.now()}`,
      barcode: submittedBarcode,
      name: missingName.trim(),
      brand: missingBrand.trim(),
      ingredients: missingIngredients.trim(),
      imageUrl: missingImageUrl.trim(),
      contact: '',
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    await saveSubmissions([submission, ...current]);
    setMissingSubmitted(true);
    setMissingSubmissionOpen(false);
  };

  const toggleWatchlist = async () => {
    if (!product) return;
    const current = await getWatchlist();
    const exists = current.some((item) => item.barcode === product.barcode);
    const next = exists
      ? current.filter((item) => item.barcode !== product.barcode)
      : [
          {
            barcode: product.barcode,
            name: product.name,
            brand: product.brands.join(', '),
            ingredients: product.ingredients,
            status: product.status,
            addedAt: new Date().toISOString(),
          },
          ...current,
        ];
    await saveWatchlist(next);
    setWatchlisted(!exists);
  };

  const addToShoppingList = async () => {
    if (!product) return;
    const current = await getShoppingList();
    if (current.some((item) => item.barcode === product.barcode)) {
      Alert.alert(translate(language, 'shoppingList'), translate(language, 'alreadyInShopping'));
      return;
    }
    await saveShoppingList([
      ...current,
      {
        id: `${Date.now()}`,
        name: product.name,
        barcode: product.barcode,
        purchased: false,
      },
    ]);
    Alert.alert(translate(language, 'shoppingList'), translate(language, 'addedToShopping'));
  };

  if (ingredientMode) {
    const result = assessIngredients(ingredients);
    return (
      <ScrollView contentContainerStyle={styles.screenContent}>
        <TopBar title="Ingredient Check" />
        <View style={[styles.card, lightTheme && styles.cardLight]}>
          <Text style={[styles.sectionTitle, lightTheme && styles.lightText]}>{translate(language, 'enterIngredients')}</Text>
          <TextInput
            value={ingredients}
            onChangeText={setIngredients}
            multiline
            placeholder={translate(language, 'ingredientsPlaceholder')}
            placeholderTextColor="#777C8E"
            style={[styles.ingredientInput, lightTheme && styles.manualInputLight]}
          />
          {ingredients.trim() && (
            <View style={styles.assessmentCard}>
              <Text style={[styles.assessmentTitle, { color: statusConfig[result.status].color }]}>
                {statusConfig[result.status].symbol} {statusConfig[result.status].label}
              </Text>
              {result.reasons.map((reason) => (
                <Text key={reason} style={[styles.reasonText, lightTheme && styles.lightMutedText]}>• {reason}</Text>
              ))}
            </View>
          )}
          <Pressable style={styles.secondaryButton} onPress={() => setIngredientMode(false)}>
            <Text style={styles.secondaryButtonText}>{translate(language, 'backToScan')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.scanScreen}>
      <TopBar title="Scan" />
      {!scanned ? (
        <>
          {permission?.granted ? (
            <View style={styles.cameraContainer}>
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
                onBarcodeScanned={({ data }) => { if (!scanned) lookup(data); }}
              />
              <View style={styles.scanFrame} pointerEvents="none" />
            </View>
          ) : (
            <View style={[styles.permissionCard, lightTheme && styles.permissionCardLight]}>
              <Ionicons name="camera" size={34} color={colors.gold} />
              <Text style={[styles.permissionTitle, lightTheme && styles.lightText]}>{translate(language, 'cameraNeeded')}</Text>
              <Pressable style={styles.primaryButton} onPress={requestPermission}>
                <Text style={styles.primaryButtonText}>{translate(language, 'enableCamera')}</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.manualCard}>
            <Text style={[styles.manualLabel, lightTheme && styles.lightText]}>{translate(language, 'barcodePlaceholder')}</Text>
            <View style={styles.manualRow}>
              <TextInput
                value={barcode}
                onChangeText={(value) => setBarcode(value.replace(/[^0-9]/g, ''))}
                placeholder={translate(language, 'searchPlaceholder')}
                placeholderTextColor="#777C8E"
                keyboardType="number-pad"
                contextMenuHidden={false}
                selectTextOnFocus
                autoComplete="off"
                textContentType="none"
                style={[styles.manualInput, lightTheme && styles.manualInputLight]}
              />
              <Pressable style={styles.lookupButton} onPress={() => lookup(barcode)}>
                <Ionicons name="search" size={21} color={colors.background} />
              </Pressable>
            </View>
            <Pressable onPress={() => setIngredientMode(true)}>
              <Text style={styles.ingredientLink}>{translate(language, 'manualIngredients')}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <ScrollView contentContainerStyle={styles.screenContent}>
          {loading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color={colors.gold} />
              <Text style={styles.loadingText}>{translate(language, 'checkingSource')}</Text>
            </View>
          ) : error ? (
            <View style={[styles.card, lightTheme && styles.cardLight]}>
              <Text style={[styles.sectionTitle, lightTheme && styles.lightText]}>{translate(language, 'productUnavailable')}</Text>
              <Text style={[styles.reasonText, lightTheme && styles.lightMutedText]}>{error}</Text>
              <Pressable style={styles.primaryButton} onPress={reset}>
                <Text style={styles.primaryButtonText}>{translate(language, 'scanAnother')}</Text>
              </Pressable>
            </View>
          ) : product ? (
            <View style={[styles.card, lightTheme && styles.cardLight]}>
              <View style={[styles.statusPill, { borderColor: statusConfig[product.status].color }]}>
                <Text style={[styles.statusPillText, { color: statusConfig[product.status].color }]}>
                  {statusConfig[product.status].symbol} {statusConfig[product.status].label}
                </Text>
              </View>
              <Text style={[styles.productName, lightTheme && styles.lightText]}>{product.name}</Text>
              {product.brands.length > 0 && <Text style={[styles.brandText, lightTheme && styles.lightMutedText]}>{product.brands.join(', ')}</Text>}
              {product.reasons.map((reason) => (
                <Text key={reason} style={[styles.reasonText, lightTheme && styles.lightMutedText]}>• {reason}</Text>
              ))}
              {(product.explanations || product.explanation) ? (
                <View style={[styles.detailInsightRed, lightTheme && styles.detailInsightRedLight]}>
                  <Text style={[styles.detailInsightText, lightTheme && styles.lightText]}>
                    {product.explanations
                      ? product.explanations[
                          language === 'ar'
                            ? 'ar'
                            : language === 'fr'
                              ? 'fr'
                              : language === 'pt'
                                ? 'pt'
                                : language === 'de'
                                  ? 'de'
                                  : 'en'
                        ]
                      : product.explanation}
                  </Text>
                </View>
              ) : null}
              <Text style={styles.detailLabel}>{translate(language, 'ingredientsLabel')}</Text>
              <Text style={styles.detailValue}>{product.ingredients || 'No ingredient list available.'}</Text>
              <Text style={styles.sourceText}>
                Sources checked: {product.sourcesChecked.join(' · ')}
              </Text>

              {product.name === 'Unknown product' && !missingSubmitted && (
                <View style={[styles.missingSubmissionCard, lightTheme && styles.missingSubmissionCardLight]}>
                  {!missingSubmissionOpen ? (
                    <>
                      <Text style={[styles.missingSubmissionTitle, lightTheme && styles.lightText]}>{translate(language, 'productNotFound')}</Text>
                      <Text style={[styles.reasonText, lightTheme && styles.lightMutedText]}>
                        Submit the label details so an administrator can verify it.
                      </Text>
                      <Pressable
                        style={styles.submitProductButton}
                        onPress={() => setMissingSubmissionOpen(true)}
                      >
                        <Ionicons name="paper-plane" size={18} color={colors.background} />
                        <Text style={styles.submitProductButtonText}>{translate(language, 'submitProductCheck')}</Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <Text style={styles.missingSubmissionTitle}>{translate(language, 'submitProductCheck')}</Text>
                      <Text style={styles.formLabel}>{translate(language, 'barcodeRequired')}</Text>
                      <TextInput value={product.barcode} editable={false} style={[styles.webInput, styles.readOnlyInput]} />
                      <Text style={styles.formLabel}>{translate(language, 'productName')}</Text>
                      <TextInput value={missingName} onChangeText={setMissingName} placeholder={translate(language, 'productName')} placeholderTextColor="#777C8E" style={styles.webInput} />
                      <Text style={styles.formLabel}>{translate(language, 'brand')}</Text>
                      <TextInput value={missingBrand} onChangeText={setMissingBrand} placeholder={translate(language, 'brand')} placeholderTextColor="#777C8E" style={styles.webInput} />
                      <Text style={styles.formLabel}>{translate(language, 'ingredientsOptional')}</Text>
                      <TextInput value={missingIngredients} onChangeText={setMissingIngredients} placeholder={translate(language, 'ingredientsPlaceholder')} placeholderTextColor="#777C8E" multiline style={[styles.webInput, styles.webTextarea]} />
                      <Text style={styles.formLabel}>{translate(language, 'labelImage')}</Text>
                      <TextInput value={missingImageUrl} onChangeText={setMissingImageUrl} placeholder="https://" placeholderTextColor="#777C8E" autoCapitalize="none" style={styles.webInput} />
                      <View style={styles.missingSubmissionActions}>
                        <Pressable style={styles.secondaryButton} onPress={() => setMissingSubmissionOpen(false)}>
                          <Text style={styles.secondaryButtonText}>{translate(language, 'cancel')}</Text>
                        </Pressable>
                        <Pressable style={styles.submitProductButton} onPress={submitMissingProduct}>
                          <Ionicons name="paper-plane" size={18} color={colors.background} />
                          <Text style={styles.submitProductButtonText}>{translate(language, 'submit')}</Text>
                        </Pressable>
                      </View>
                    </>
                  )}
                </View>
              )}

              {missingSubmitted && (
                <View style={styles.submissionSuccessInline}>
                  <Ionicons name="checkmark-circle" size={24} color={colors.gold} />
                  <Text style={styles.submissionSuccessText}>{translate(language, 'submittedReview')}</Text>
                </View>
              )}

              <View style={styles.productActionsRow}>
                <Pressable
                  accessibilityRole="button"
                  style={[styles.productAction, watchlisted && styles.productActionActive]}
                  onPress={toggleWatchlist}
                >
                  <Ionicons name={watchlisted ? 'bookmark' : 'bookmark-outline'} size={20} color={watchlisted ? colors.background : colors.gold} />
                  <Text style={[styles.productActionText, watchlisted && styles.productActionTextActive]}>
                    {watchlisted ? translate(language, 'watchlistSaved') : translate(language, 'watchlist')}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" style={styles.productAction} onPress={addToShoppingList}>
                  <Ionicons name="cart-outline" size={20} color={colors.gold} />
                  <Text style={styles.productActionText}>{translate(language, 'addToList')}</Text>
                </Pressable>
              </View>
              <Pressable style={styles.primaryButton} onPress={reset}>
                <Text style={styles.primaryButtonText}>{translate(language, 'scanAnother')}</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

function CompareScreen() {
  const { theme, language } = useAppearance();
  const lightTheme = theme === 'light';
  const [selected, setSelected] = useState<string[]>([]);
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [view, setView] = useState<'select' | 'comparison' | 'details'>('select');
  const [detailIndex, setDetailIndex] = useState(0);

  useEffect(() => {
    getScanHistory().then(setHistory);
  }, []);

  const clearCompare = () => {
    setSelected([]);
    setDetailIndex(0);
    setView('select');
  };

  const toggle = (name: string) => {
    setSelected((current) =>
      current.includes(name)
        ? current.filter((item) => item !== name)
        : current.length < 2
          ? [...current, name]
          : current,
    );
  };

  const compareProducts = history.slice(0, 20).map((item) => ({
    name: item.name,
    brand: item.brand,
    barcode: item.barcode,
    status: item.status,
    nutrition: { calories: 0, sugar: 0, fat: 0, protein: 0 },
    alcohol: 'Nutrition details unavailable',
  }));
  const selectedProducts = compareProducts.filter((product) =>
    selected.includes(product.barcode),
  );

  if (view === 'comparison' && selectedProducts.length === 2) {
    const maxCalories = Math.max(...selectedProducts.map((product) => product.nutrition.calories));
    const nutritionRows = [
      ['Calories', 'calories', 'kcal'],
      ['Sugar', 'sugar', 'g'],
      ['Fat', 'fat', 'g'],
      ['Protein', 'protein', 'g'],
    ] as const;

    return (
      <ScrollView
        style={lightTheme ? styles.lightScreen : undefined}
        contentContainerStyle={styles.compareScroll}
      >
        <View style={styles.compareHeader}>
          <Text style={[styles.comparePageTitle, lightTheme && styles.lightText]}>
            {translate(language, 'compareProducts')}
          </Text>
          <Pressable style={styles.doneButton} onPress={clearCompare}>
            <Text style={styles.doneButtonText}>{translate(language, 'done')}</Text>
          </Pressable>
        </View>

        {selectedProducts.map((product, index) => (
          <Pressable
            key={product.name}
            style={[styles.comparedProductRow, lightTheme && styles.comparedProductRowLight]}
            onPress={() => {
              setDetailIndex(index);
              setView('details');
            }}
          >
            <Text style={styles.comparedNumber}>{index + 1}</Text>
            <View style={styles.comparedImage}>
              <MaterialCommunityIcons name="package-variant" size={38} color="#787E91" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.comparedName, lightTheme && styles.lightText]}>{product.name}</Text>
              <Text style={[styles.comparedBrand, lightTheme && styles.lightMutedText]}>{product.brand}</Text>
              <Text style={[styles.comparedStatus, { color: statusConfig[product.status].color }]}>
                {statusConfig[product.status].symbol} {statusConfig[product.status].label}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color="#CBD0DC" />
          </Pressable>
        ))}

        <View style={styles.vsBadge}><Text style={styles.vsText}>VS</Text></View>

        <View style={styles.nutritionSection}>
          <View style={styles.nutritionTitleRow}>
            <Ionicons name="stats-chart" size={24} color={colors.gold} />
            <Text style={[styles.nutritionTitle, lightTheme && styles.lightText]}>
              {translate(language, 'detailedNutrition')}
            </Text>
          </View>

          {nutritionRows.map(([label, key, unit]) => (
            <View key={label} style={styles.nutritionRow}>
              <View style={styles.nutritionProductLabels}>
                <View style={styles.nutritionProductName}>
                  <Text style={styles.miniNumber}>1</Text>
                  <Text style={styles.nutritionNameText} numberOfLines={2}>{selectedProducts[0].name}</Text>
                </View>
                <View style={styles.nutritionProductName}>
                  <Text style={styles.miniNumber}>2</Text>
                  <Text style={styles.nutritionNameText} numberOfLines={2}>{selectedProducts[1].name}</Text>
                </View>
              </View>
              <Text style={[styles.nutritionLabel, lightTheme && styles.lightMutedText]}>{label}</Text>
              <View style={styles.nutritionValues}>
                {selectedProducts.map((product, index) => {
                  const value = product.nutrition[key];
                  const denominator = key === 'calories' ? maxCalories : Math.max(
                    selectedProducts[0].nutrition[key],
                    selectedProducts[1].nutrition[key],
                  );
                  const width = denominator ? `${Math.min(100, (value / denominator) * 100)}%` : '0%';
                  return (
                    <View
                      key={product.name}
                      style={[
                        styles.nutritionValueCard,
                        lightTheme && styles.nutritionValueCardLight,
                        index === 1 && styles.nutritionValueCardAlt,
                        lightTheme && index === 1 && styles.nutritionValueCardAltLight,
                      ]}
                    >
                      <Text style={[
                        styles.nutritionValue,
                        lightTheme && styles.lightText,
                        index === 1 && styles.nutritionValueAlt,
                        lightTheme && index === 1 && styles.lightGoldText,
                      ]}>
                        {value === undefined ? '—' : `${value.toLocaleString('en-US')},0`.replace(',0', '')} <Text style={styles.nutritionUnit}>{unit}</Text>
                      </Text>
                      <View style={styles.nutritionBarTrack}>
                        <View style={[styles.nutritionBarFill, index === 1 && styles.nutritionBarFillAlt, { width }]} />
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    );
  }

  if (view === 'details' && selectedProducts[detailIndex]) {
    const product = selectedProducts[detailIndex];
    return (
      <View style={styles.detailsScreen}>
        <View style={styles.detailsHeader}>
          <Pressable style={styles.backButton} onPress={() => setView('comparison')}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.detailsTitle, lightTheme && styles.lightText]}>{translate(language, 'compareProducts')}</Text>
          <Pressable style={styles.doneButton} onPress={clearCompare}>
            <Text style={styles.doneButtonText}>{translate(language, 'done')}</Text>
          </Pressable>
        </View>

        <ScrollView
          style={lightTheme ? styles.lightScreen : undefined}
          contentContainerStyle={styles.detailsContent}
        >
          <View style={styles.detailProductTitleRow}>
            <Text style={styles.detailNumber}>{detailIndex + 1}</Text>
            <Text style={[styles.detailProductTitle, lightTheme && styles.lightText]}>{product.name}</Text>
          </View>
          <Text style={[styles.detailAlcohol, lightTheme && styles.lightMutedText]}>{product.alcohol}</Text>

          <Text style={[styles.detailSectionTitle, lightTheme && styles.lightText]}>{translate(language, 'positive')}</Text>
          <View style={[styles.detailInsightGold, lightTheme && styles.detailInsightGoldLight]}>
            <Text style={styles.detailEmoji}>🍕</Text>
            <Text style={[styles.detailInsightText, lightTheme && styles.lightText]}>
              {product.nutrition.fat <= 1 ? 'Low fat level' : 'Contains fat in a moderate or high amount'}
            </Text>
          </View>
          <View style={[styles.detailInsightGold, lightTheme && styles.detailInsightGoldLight]}>
            <Text style={styles.detailEmoji}>🥫</Text>
            <Text style={[styles.detailInsightText, lightTheme && styles.lightText]}>
              This product contains protein which is vital for building and repairing tissues.
            </Text>
          </View>

          <Text style={[styles.detailSectionTitle, lightTheme && styles.lightText]}>{translate(language, 'negative')}</Text>
          {[
            ['High sugar levels', '🍬'],
            ['High calories', 'KCAL'],
            ['E422: Mushbooh - glycerol source should be verified', null],
            ['E330: Halal - citric acid', null],
          ].map(([text, icon]) => (
            <View key={text} style={[styles.detailInsightRed, lightTheme && styles.detailInsightRedLight]}>
              {icon && icon !== 'KCAL' ? <Text style={styles.detailEmoji}>{icon}</Text> : icon === 'KCAL' ? <View style={styles.kcalIcon}><Text style={styles.kcalText}>KCAL</Text></View> : null}
              <Text style={[styles.detailInsightText, lightTheme && styles.lightText]}>{text}</Text>
            </View>
          ))}

          <Pressable
            style={styles.clearSelectionButton}
            onPress={clearCompare}
          >
            <Ionicons name="trash" size={22} color="#FF7A86" />
            <Text style={styles.clearSelectionText}>{translate(language, 'clear')} Selection</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.compareSelectionScreen}>
      <ScrollView
        contentContainerStyle={[styles.screenContent, styles.compareSelectionContent]}
        showsVerticalScrollIndicator={false}
        style={lightTheme ? styles.lightScreen : undefined}
      >
        <Text style={[styles.pageTitle, lightTheme && styles.lightText]}>{translate(language, 'compareProducts')}</Text>
        <View style={[styles.compareInfo, lightTheme && styles.compareInfoLight]}>
          <View style={styles.compareInfoText}>
            <Text style={[styles.sectionTitle, lightTheme && styles.lightText]}>{translate(language, 'selectToCompare')}</Text>
            <Text style={[styles.compareHint, lightTheme && styles.lightMutedText]}>{translate(language, 'chooseTwo')}</Text>
          </View>
          <View style={styles.compareCountWrap}>
            <Text style={[styles.compareCount, lightTheme && styles.lightText]}>{selected.length}</Text>
            <Text style={[styles.compareCountLabel, lightTheme && styles.lightMutedText]}>{translate(language, 'ofTwo')}</Text>
          </View>
        </View>

        {compareProducts.length === 0 ? (
          <View style={[styles.emptyWatchlist, lightTheme && styles.lightScreen]}>
            <View style={styles.emptyIcon}>
              <Ionicons name="git-compare-outline" size={58} color={colors.gold} />
            </View>
            <Text style={[styles.emptyTitle, lightTheme && styles.lightText]}>
              No scan history yet
            </Text>
            <Text style={[styles.emptyText, lightTheme && styles.lightMutedText]}>
              Scan products first, then select two saved scans to compare.
            </Text>
          </View>
        ) : (
        <View style={styles.productGrid}>
          {compareProducts.map((product) => {
            const active = selected.includes(product.barcode);
            const config = statusConfig[product.status];
            return (
              <Pressable
                key={product.barcode}
                accessibilityRole="checkbox"
                accessibilityLabel={`Select ${product.name} for comparison`}
                accessibilityState={{ checked: active }}
                style={[
                  styles.productTile,
                  lightTheme && styles.productTileLight,
                  active && styles.productTileActive,
                  active && lightTheme && styles.productTileActiveLight,
                ]}
                onPress={() => toggle(product.barcode)}
              >
                <View style={[styles.productImagePlaceholder, lightTheme && styles.productImagePlaceholderLight]}>
                  <MaterialCommunityIcons name="package-variant" size={52} color="#787E91" />
                  <View style={[styles.statusPill, styles.tileStatus]}>
                    <Text style={[styles.statusPillText, { color: config.color }]}>
                      {config.symbol} {config.label}
                    </Text>
                  </View>
                  {active && (
                    <View style={[styles.tileCheck, lightTheme && styles.tileCheckLight]}>
                      <Ionicons name="checkmark" size={18} color={lightTheme ? '#FFFFFF' : colors.background} />
                    </View>
                  )}
                </View>
                <View style={styles.productTileBody}>
                  <Text style={[styles.productTileName, lightTheme && styles.lightText]} numberOfLines={2}>
                    {product.name}
                  </Text>
                  <Text style={[styles.productTileBrand, lightTheme && styles.lightMutedText]} numberOfLines={1}>
                    {product.brand || 'Unknown brand'}
                  </Text>
                  <View style={styles.productTileMetaRow}>
                    <View style={[styles.productBarcodeIcon, lightTheme && styles.productBarcodeIconLight]}>
                      <Ionicons name="barcode-outline" size={16} color={lightTheme ? '#607080' : colors.muted} />
                    </View>
                    <Text style={[styles.productTileBarcode, lightTheme && styles.lightMutedText]} numberOfLines={1}>
                      {product.barcode}
                    </Text>
                  </View>
                </View>
                {active && (
                  <View style={[styles.productSelectedStripe, lightTheme && styles.productSelectedStripeLight]}>
                    <Text style={[styles.productSelectedText, lightTheme && styles.productSelectedTextLight]}>
                      Selected
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
        )}
      </ScrollView>

      <View style={styles.fixedCompareActions}>
        {selected.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear selected products"
            style={styles.clearSelectionCompact}
            onPress={clearCompare}
          >
            <Ionicons name="trash-outline" size={20} color="#FF7A86" />
            <Text style={styles.clearSelectionCompactText}>{translate(language, 'clear')}</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: selected.length !== 2 }}
          style={[
            styles.compareSelectedButtonFixed,
            selected.length !== 2 && styles.compareSelectedButtonDisabled,
          ]}
          onPress={() => {
            if (selected.length === 2) setView('comparison');
          }}
        >
          <Ionicons
            name="git-compare"
            size={22}
            color={selected.length === 2 ? colors.background : '#777D8C'}
          />
          <Text
            style={[
              styles.compareSelectedButtonTextFixed,
              selected.length !== 2 && styles.compareSelectedButtonTextDisabled,
            ]}
          >
            {translate(language, 'compareSelected')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function WatchlistScreen() {
  const { theme, language } = useAppearance();
  const lightTheme = theme === 'light';
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [history, setHistory] = useState<ScanHistoryItem[]>([]);

  useEffect(() => {
    getWatchlist().then(setItems);
    getScanHistory().then(setHistory);
  }, []);

  const removeItem = async (barcode: string) => {
    const next = items.filter((item) => item.barcode !== barcode);
    await saveWatchlist(next);
    setItems(next);
  };

  const clearHistory = async () => {
    await clearScanHistory();
    setHistory([]);
  };

  return (
    <ScrollView
      style={lightTheme ? styles.lightScreen : undefined}
      contentContainerStyle={styles.screenContent}
    >
      <Text style={[styles.pageTitle, lightTheme && styles.lightText]}>{translate(language, 'watchlist')}</Text>
      {items.length === 0 ? (
        <View style={styles.emptyWatchlist}>
          <View style={styles.emptyIcon}>
            <Ionicons name="bookmark" size={58} color={colors.gold} />
          </View>
          <Text style={[styles.emptyTitle, lightTheme && styles.lightText]}>{translate(language, 'noWatchlist')}</Text>
          <Text style={[styles.emptyText, lightTheme && styles.lightMutedText]}>
            {translate(language, 'watchlistDescription')}
          </Text>
        </View>
      ) : (
        <View style={styles.watchlistItems}>
          {items.map((item) => (
            <View key={item.barcode} style={[styles.watchlistItem, lightTheme && styles.watchlistItemLight]}>
              <View style={styles.watchlistItemIcon}>
                <Ionicons name="cube-outline" size={28} color={colors.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.watchlistItemName, lightTheme && styles.lightText]}>{item.name}</Text>
                <Text style={[styles.watchlistItemBrand, lightTheme && styles.lightMutedText]}>{item.brand || 'Unknown brand'} · {item.barcode}</Text>
                <Text style={[styles.watchlistItemStatus, { color: statusConfig[item.status].color }]}>
                  {statusConfig[item.status].symbol} {statusConfig[item.status].label}
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.name}`} onPress={() => removeItem(item.barcode)}>
                <Ionicons name="trash-outline" size={21} color="#FF7A86" />
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <View style={[styles.watchlistFeatures, lightTheme && styles.watchlistFeaturesLight]}>
        {[
          ['notifications', translate(language, 'notifyChanges')],
          ['time', translate(language, 'trackUpdates')],
          ['shield-checkmark', translate(language, 'stayInformed')],
        ].map(([icon, text]) => (
          <View key={text} style={styles.featureRow}>
            <View style={styles.featureIcon}>
              <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={22} color={colors.gold} />
            </View>
            <Text style={[styles.featureText, lightTheme && styles.lightText]}>{text}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.watchlistHint, lightTheme && styles.lightMutedText]}>
        {translate(language, 'watchlistHint')}
      </Text>
      {history.length > 0 && (
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={[styles.historyTitle, lightTheme && styles.lightText]}>{translate(language, 'recentScans')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear scan history"
              style={styles.historyClearButton}
              onPress={clearHistory}
            >
              <Ionicons name="trash-outline" size={17} color="#FF7A86" />
              <Text style={styles.historyClearText}>{translate(language, 'clear')}</Text>
            </Pressable>
          </View>
          {history.slice(0, 10).map((item) => (
            <View key={`${item.barcode}-${item.scannedAt}`} style={[styles.historyRow, lightTheme && styles.historyRowLight]}>
              <Ionicons name="time-outline" size={18} color={colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.historyName, lightTheme && styles.lightText]}>{item.name}</Text>
                <Text style={[styles.historyMeta, lightTheme && styles.lightMutedText]}>{item.brand || 'Unknown brand'} · {item.barcode}</Text>
              </View>
              <Text style={[styles.historyStatus, { color: statusConfig[item.status].color }]}>
                {statusConfig[item.status].symbol}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function SubmitProductScreen() {
  const { theme, language } = useAppearance();
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [contact, setContact] = useState('');
  const [submissionsEnabled, setSubmissionsEnabled] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    getWebsiteSettings().then((settings) => setSubmissionsEnabled(settings.submissionsEnabled));
    if (Platform.OS === 'web') {
      const browserStorage = (globalThis as typeof globalThis & {
        sessionStorage?: { getItem: (key: string) => string | null; removeItem: (key: string) => void };
      }).sessionStorage;
      const storedBarcode = browserStorage?.getItem('halalscanner:pending-barcode');
      if (storedBarcode) {
        setBarcode(storedBarcode);
        browserStorage?.removeItem('halalscanner:pending-barcode');
      }
    }
  }, []);

  const submit = async () => {
    if (!barcode.trim()) {
      Alert.alert(translate(language, 'barcodeRequiredSubmit'), translate(language, 'addBarcode'));
      return;
    }

    const current = await getSubmissions();
    const submission: ProductSubmission = {
      id: `${Date.now()}`,
      barcode: barcode.trim(),
      name: name.trim(),
      brand: brand.trim(),
      ingredients: ingredients.trim(),
      imageUrl: imageUrl.trim(),
      contact: contact.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    await saveSubmissions([submission, ...current]);
    setSubmitted(true);
    setBarcode('');
    setName('');
    setBrand('');
    setIngredients('');
    setImageUrl('');
    setContact('');
  };

  return (
    <ScrollView
      style={[
        styles.webPageScroll,
        theme === 'light' ? styles.lightScreen : undefined,
      ]}
      contentContainerStyle={[styles.screenContent, styles.webFormContent]}
    >
      <Text style={[styles.pageTitle, theme === 'light' && styles.lightText]}>{translate(language, 'submitProduct')}</Text>
      <Text style={[styles.webIntro, theme === 'light' && styles.lightMutedText]}>
        Send product details for community and administrator review. Submission does not guarantee a halal decision.
      </Text>

      {!submissionsEnabled ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{translate(language, 'submissionsPaused')}</Text>
          <Text style={styles.reasonText}>{translate(language, 'submissionsPausedText')}</Text>
        </View>
      ) : submitted ? (
        <View style={styles.submissionSuccess}>
          <Ionicons name="checkmark-circle" size={58} color={colors.gold} />
          <Text style={styles.emptyTitle}>{translate(language, 'submissionReceived')}</Text>
          <Text style={styles.emptyText}>{translate(language, 'submissionReviewText')}</Text>
          <Pressable style={styles.primaryButton} onPress={() => setSubmitted(false)}>
            <Text style={styles.primaryButtonText}>{translate(language, 'submitAnother')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={[styles.webFormCard, theme === 'light' && styles.webFormCardLight]}>
          <View style={styles.webFormGrid}>
            <View style={styles.webFormField}>
              <Text style={[styles.formLabel, theme === 'light' && styles.formLabelLight]}>{translate(language, 'barcodeRequired')} *</Text>
              <TextInput
                value={barcode}
                onChangeText={(value) => setBarcode(value.replace(/[^0-9]/g, ''))}
                placeholder="8413178360180"
                placeholderTextColor="#777C8E"
                keyboardType="number-pad"
                style={[styles.webInput, theme === 'light' && styles.manualInputLight]}
              />
            </View>
            <View style={styles.webFormField}>
              <Text style={[styles.formLabel, theme === 'light' && styles.formLabelLight]}>{translate(language, 'productName')} ({translate(language, 'optional')})</Text>
              <TextInput value={name} onChangeText={setName} placeholder={translate(language, 'productName')} placeholderTextColor="#777C8E" style={[styles.webInput, theme === 'light' && styles.manualInputLight]} />
            </View>
            <View style={styles.webFormField}>
              <Text style={[styles.formLabel, theme === 'light' && styles.formLabelLight]}>{translate(language, 'brand')}</Text>
              <TextInput value={brand} onChangeText={setBrand} placeholder={translate(language, 'brand')} placeholderTextColor="#777C8E" style={[styles.webInput, theme === 'light' && styles.manualInputLight]} />
            </View>
            <View style={styles.webFormField}>
              <Text style={[styles.formLabel, theme === 'light' && styles.formLabelLight]}>{translate(language, 'contactOptional')}</Text>
              <TextInput value={contact} onChangeText={setContact} placeholder="you@example.com" placeholderTextColor="#777C8E" autoCapitalize="none" keyboardType="email-address" style={[styles.webInput, theme === 'light' && styles.manualInputLight]} />
            </View>
          </View>

          <Text style={[styles.formLabel, theme === 'light' && styles.formLabelLight]}>{translate(language, 'ingredientsOptional')} ({translate(language, 'optional')})</Text>
          <TextInput
            value={ingredients}
            onChangeText={setIngredients}
            placeholder="Paste the full ingredient list..."
            placeholderTextColor="#777C8E"
            multiline
            style={[styles.webInput, styles.webTextarea, theme === 'light' && styles.manualInputLight]}
          />

          <Text style={[styles.formLabel, theme === 'light' && styles.formLabelLight]}>{translate(language, 'labelImage')}</Text>
          <TextInput value={imageUrl} onChangeText={setImageUrl} placeholder="https://" placeholderTextColor="#777C8E" autoCapitalize="none" keyboardType="url" style={[styles.webInput, theme === 'light' && styles.manualInputLight]} />

          <Pressable style={styles.submitProductButton} onPress={submit}>
            <Ionicons name="paper-plane" size={20} color={colors.background} />
            <Text style={styles.submitProductButtonText}>{translate(language, 'submitForReview')}</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function AdminScreen() {
  const { theme, language } = useAppearance();
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [products, setProducts] = useState<ManagedProduct[]>([]);
  const [submissions, setSubmissions] = useState<ProductSubmission[]>([]);
  const [activity, setActivity] = useState<AdminActivity[]>([]);
  const [databaseMetadata, setDatabaseMetadata] = useState<GlobalDatabaseMetadata>({
    lastUpdatedAt: '',
    updatedProductCount: 0,
    source: 'Local browser database',
  });
  const [adminView, setAdminView] = useState<'overview' | 'submissions' | 'products' | 'database' | 'settings'>('overview');
  const [submissionFilter, setSubmissionFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [selectedSubmissionId, setSelectedSubmissionId] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [editingProductId, setEditingProductId] = useState('');
  const [settings, setSettings] = useState<WebsiteSettings>({
    maintenanceMode: false,
    submissionsEnabled: true,
    announcement: '',
  });
  const [productName, setProductName] = useState('');
  const [productBrand, setProductBrand] = useState('');
  const [productBarcode, setProductBarcode] = useState('');
  const [productStatus, setProductStatus] = useState<ProductStatus>('review');
  const [productIngredients, setProductIngredients] = useState('');

  useEffect(() => {
    if (!authenticated) return;
    getProducts().then(setProducts);
    getSubmissions().then(setSubmissions);
    getWebsiteSettings().then(setSettings);
    getAdminActivity().then(setActivity);
    getDatabaseMetadata().then(setDatabaseMetadata);
  }, [authenticated]);

  const login = () => {
    if (password === 'admin') setAuthenticated(true);
    else Alert.alert('Access denied', translate(language, 'localPassword'));
  };

  const addProduct = async () => {
    if (!productBarcode.trim()) {
      Alert.alert('Missing details', translate(language, 'barcodeRequiredSubmit'));
      return;
    }
    const product: ManagedProduct = {
      id: `${Date.now()}`,
      barcode: productBarcode.trim(),
      name: productName.trim() || 'Unknown product',
      brand: productBrand.trim(),
      ingredients: productIngredients.trim(),
      status: productStatus,
    };
    const next = [product, ...products];
    await saveProducts(next);
    setProducts(next);
    setProductBarcode('');
    setProductName('');
    setProductBrand('');
    setProductIngredients('');
    await addActivity('product', 'Product added', `${product.name} · ${product.barcode}`);
  };

  const updateSettings = async (next: WebsiteSettings) => {
    setSettings(next);
    await saveWebsiteSettings(next);
    await addActivity('settings', 'Website settings updated', 'Submission availability or announcement changed');
  };

  const addActivity = async (
    type: AdminActivity['type'],
    title: string,
    detail: string,
  ) => {
    const item: AdminActivity = {
      id: `${Date.now()}`,
      type,
      title,
      detail,
      createdAt: new Date().toISOString(),
    };
    const next = [item, ...activity].slice(0, 50);
    await saveAdminActivity(next);
    setActivity(next);
  };

  const updateSubmission = async (
    submission: ProductSubmission,
    status: ProductSubmission['status'],
  ) => {
    const next = submissions.map((item) =>
      item.id === submission.id ? { ...item, status } : item,
    );
    await saveSubmissions(next);
    setSubmissions(next);

    if (status === 'approved') {
      const nextProduct: ManagedProduct = {
        id: submission.id,
        barcode: submission.barcode,
        name: submission.name.trim() || 'Unknown product',
        brand: submission.brand,
        ingredients: submission.ingredients,
        status: 'review',
        imageUrl: submission.imageUrl || undefined,
      };
      const nextProducts = [nextProduct, ...(await getProducts())].filter(
        (product, index, all) =>
          all.findIndex((item) => item.barcode === product.barcode) === index,
      );
      await saveProducts(nextProducts);
      await saveOfflineCache(nextProducts);
      setProducts(nextProducts);
    }

    await addActivity(
      'submission',
      `Submission ${status}`,
      `${submission.name || 'Unknown product'} · ${submission.barcode}`,
    );
  };

  const saveEditedProduct = async () => {
    if (!editingProductId) return;
    const next = products.map((product) =>
      product.id === editingProductId
        ? {
            ...product,
            name: productName.trim() || 'Unknown product',
            brand: productBrand.trim(),
            barcode: productBarcode.trim(),
            ingredients: productIngredients,
            status: productStatus,
          }
        : product,
    );
    await saveProducts(next);
    await saveOfflineCache(next);
    setProducts(next);
    setEditingProductId('');
    setProductName('');
    setProductBrand('');
    setProductBarcode('');
    setProductIngredients('');
    setProductStatus('review');
    await addActivity('product', 'Product updated', 'Global product record edited');
  };

  const deleteProduct = async (product: ManagedProduct) => {
    const next = products.filter((item) => item.id !== product.id);
    await saveProducts(next);
    await saveOfflineCache(next);
    setProducts(next);
    await addActivity('product', 'Product deleted', `${product.name} · ${product.barcode}`);
  };

  const beginEditProduct = (product: ManagedProduct) => {
    setEditingProductId(product.id);
    setProductName(product.name);
    setProductBrand(product.brand);
    setProductBarcode(product.barcode);
    setProductIngredients(product.ingredients);
    setProductStatus(product.status);
    setAdminView('products');
  };

  const updateGlobalDatabase = async () => {
    await saveProducts(products);
    await saveOfflineCache(products);
    const metadata: GlobalDatabaseMetadata = {
      lastUpdatedAt: new Date().toISOString(),
      updatedProductCount: products.length,
      source: 'Local browser database',
    };
    await saveDatabaseMetadata(metadata);
    setDatabaseMetadata(metadata);
    await addActivity('product', 'Global database updated', `${products.length} products published`);
  };

  if (!authenticated) {
    return (
      <View style={styles.adminLoginScreen}>
        <View style={[styles.adminLoginCard, theme === 'light' && styles.adminLoginCardLight]}>
          <View style={styles.adminLogo}><Ionicons name="shield-checkmark" size={38} color={colors.gold} /></View>
          <Text style={[styles.adminLoginTitle, theme === 'light' && styles.lightText]}>{translate(language, 'adminLogin')}</Text>
          <Text style={[styles.adminLoginSubtitle, theme === 'light' && styles.lightMutedText]}>{translate(language, 'adminLoginText')}</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={translate(language, 'password')}
            placeholderTextColor="#777C8E"
            secureTextEntry
            style={[styles.webInput, theme === 'light' && styles.manualInputLight]}
          />
          <Pressable style={styles.submitProductButton} onPress={login}>
            <Text style={styles.submitProductButtonText}>{translate(language, 'signIn')}</Text>
          </Pressable>
          {Platform.OS === 'web' && <Text style={styles.demoCredential}>{translate(language, 'localPassword')}</Text>}
        </View>
      </View>
    );
  }

  const filteredSubmissions = submissions.filter((submission) =>
    submissionFilter === 'all' || submission.status === submissionFilter,
  );
  const selectedSubmission = submissions.find(
    (submission) => submission.id === selectedSubmissionId,
  );
  const filteredProducts = products.filter((product) => {
    const query = productQuery.trim().toLowerCase();
    if (!query) return true;
    return [product.name, product.brand, product.barcode, product.ingredients]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  const adminNav: { key: typeof adminView; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'overview', label: 'Overview', icon: 'grid-outline' },
    { key: 'submissions', label: 'Submissions', icon: 'clipboard-outline' },
    { key: 'products', label: 'Products', icon: 'cube-outline' },
    { key: 'database', label: 'Global database', icon: 'server-outline' },
    { key: 'settings', label: 'Settings', icon: 'settings-outline' },
  ];

  return (
    <View style={[styles.adminDashboard, theme === 'light' && styles.adminDashboardLight]}>
      <View style={[styles.adminSidebar, theme === 'light' && styles.adminSidebarLight]}>
        <View style={styles.adminBrandRow}>
          <View style={styles.adminBrandIcon}>
            <Ionicons name="shield-checkmark" size={22} color={colors.background} />
          </View>
          <View>
            <Text style={[styles.adminBrandTitle, theme === 'light' && styles.lightText]}>HalalScanner</Text>
            <Text style={[styles.adminBrandSubtitle, theme === 'light' && styles.lightMutedText]}>Admin console</Text>
          </View>
        </View>
        <View style={styles.adminNavList}>
          {adminNav.map((item) => (
            <Pressable
              key={item.key}
              style={[
                styles.adminNavItem,
                adminView === item.key && styles.adminNavItemActive,
                theme === 'light' && adminView === item.key && styles.adminNavItemActiveLight,
              ]}
              onPress={() => setAdminView(item.key)}
            >
              <Ionicons
                name={item.icon}
                size={19}
                color={adminView === item.key ? colors.gold : theme === 'light' ? '#66756F' : '#AEB2C1'}
              />
              <Text
                style={[
                  styles.adminNavText,
                  theme === 'light' && styles.lightMutedText,
                  adminView === item.key && styles.adminNavTextActive,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.adminSignOut} onPress={() => setAuthenticated(false)}>
          <Ionicons name="log-out-outline" size={19} color="#FF7A86" />
          <Text style={styles.adminSignOutText}>{translate(language, 'signOut')}</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.adminMain}
        contentContainerStyle={styles.adminMainContent}
      >
        <View style={styles.adminTopbar}>
          <View>
            <Text style={[styles.adminPageTitle, theme === 'light' && styles.lightText]}>
              {adminNav.find((item) => item.key === adminView)?.label}
            </Text>
            <Text style={[styles.adminPageSubtitle, theme === 'light' && styles.lightMutedText]}>
              Platform operations and product verification
            </Text>
          </View>
          <View style={styles.adminTopActions}>
            <View style={[styles.adminHealth, theme === 'light' && styles.adminHealthLight]}>
              <View style={styles.adminHealthDot} />
              <Text style={[styles.adminHealthText, theme === 'light' && styles.lightMutedText]}>System operational</Text>
            </View>
          </View>
        </View>

        {adminView === 'overview' && (
          <View>
            <View style={styles.adminStatsGrid}>
              {[
                ['cube-outline', products.length, 'Products'],
                ['clipboard-outline', submissions.filter((item) => item.status === 'pending').length, 'Pending submissions'],
                ['checkmark-circle-outline', submissions.filter((item) => item.status === 'approved').length, 'Approved'],
                ['alert-circle-outline', submissions.filter((item) => item.status === 'rejected').length, 'Rejected'],
              ].map(([icon, value, label]) => (
                <View key={String(label)} style={[styles.adminMetricCard, theme === 'light' && styles.adminMetricCardLight]}>
                  <View style={styles.adminMetricIcon}>
                    <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={21} color={colors.gold} />
                  </View>
                  <Text style={[styles.adminMetricValue, theme === 'light' && styles.lightText]}>{value}</Text>
                  <Text style={[styles.adminMetricLabel, theme === 'light' && styles.lightMutedText]}>{label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.adminOverviewGrid}>
              <View style={[styles.adminPanel, theme === 'light' && styles.adminPanelLight]}>
                <View style={styles.adminPanelHeader}>
                  <Text style={[styles.adminPanelTitle, theme === 'light' && styles.lightText]}>Recent submissions</Text>
                  <Pressable onPress={() => setAdminView('submissions')}>
                    <Text style={styles.adminPanelLink}>View all</Text>
                  </Pressable>
                </View>
                {submissions.slice(0, 5).map((submission) => (
                  <Pressable
                    key={submission.id}
                    style={[styles.adminActivityRow, theme === 'light' && styles.adminActivityRowLight]}
                    onPress={() => {
                      setSelectedSubmissionId(submission.id);
                      setAdminView('submissions');
                    }}
                  >
                    <View style={styles.adminSubmissionIcon}>
                      <Ionicons name="cube-outline" size={20} color={colors.gold} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.adminActivityTitle, theme === 'light' && styles.lightText]}>{submission.name || 'Unknown product'}</Text>
                      <Text style={[styles.adminActivityMeta, theme === 'light' && styles.lightMutedText]}>{submission.barcode} · {submission.status}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={theme === 'light' ? '#8793A3' : '#CBD0DC'} />
                  </Pressable>
                ))}
                {submissions.length === 0 && (
                  <Text style={[styles.adminEmpty, theme === 'light' && styles.lightMutedText]}>No submissions yet.</Text>
                )}
              </View>

              <View style={[styles.adminPanel, theme === 'light' && styles.adminPanelLight]}>
                <Text style={[styles.adminPanelTitle, theme === 'light' && styles.lightText]}>Recent activity</Text>
                {activity.slice(0, 6).map((item) => (
                  <View key={item.id} style={styles.adminActivityRow}>
                    <View style={styles.adminActivityDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.adminActivityTitle, theme === 'light' && styles.lightText]}>{item.title}</Text>
                      <Text style={[styles.adminActivityMeta, theme === 'light' && styles.lightMutedText]}>{item.detail}</Text>
                    </View>
                  </View>
                ))}
                {activity.length === 0 && (
                  <Text style={[styles.adminEmpty, theme === 'light' && styles.lightMutedText]}>No administrator activity yet.</Text>
                )}
              </View>
            </View>
          </View>
        )}

        {adminView === 'submissions' && (
          <View style={styles.adminDetailLayout}>
            <View style={[styles.adminPanel, styles.adminSubmissionQueue, theme === 'light' && styles.adminPanelLight]}>
              <View style={styles.adminFilterRow}>
                {(['all', 'pending', 'approved', 'rejected'] as const).map((filter) => (
                  <Pressable
                    key={filter}
                    style={[styles.adminFilterButton, submissionFilter === filter && styles.adminFilterButtonActive]}
                    onPress={() => setSubmissionFilter(filter)}
                  >
                    <Text style={[styles.adminFilterText, submissionFilter === filter && styles.adminFilterTextActive]}>
                      {filter}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {filteredSubmissions.map((submission) => (
                <Pressable
                  key={submission.id}
                  style={[
                    styles.adminQueueRow,
                    selectedSubmissionId === submission.id && styles.adminQueueRowActive,
                    theme === 'light' && styles.adminQueueRowLight,
                  ]}
                  onPress={() => setSelectedSubmissionId(submission.id)}
                >
                  <View style={styles.adminSubmissionIcon}>
                    <Ionicons name="cube-outline" size={20} color={colors.gold} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.adminActivityTitle, theme === 'light' && styles.lightText]}>
                      {submission.name || 'Unknown product'}
                    </Text>
                    <Text style={[styles.adminActivityMeta, theme === 'light' && styles.lightMutedText]}>
                      {submission.barcode}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.adminStatusBadge,
                      submission.status === 'approved' && styles.adminStatusApproved,
                      submission.status === 'rejected' && styles.adminStatusRejected,
                    ]}
                  >
                    {submission.status}
                  </Text>
                </Pressable>
              ))}
              {filteredSubmissions.length === 0 && (
                <Text style={[styles.adminEmpty, theme === 'light' && styles.lightMutedText]}>
                  No submissions match this filter.
                </Text>
              )}
            </View>

            <View style={[styles.adminPanel, styles.adminSubmissionDetail, theme === 'light' && styles.adminPanelLight]}>
              {selectedSubmission ? (
                <>
                  <Text style={[styles.adminPanelTitle, theme === 'light' && styles.lightText]}>
                    {selectedSubmission.name || 'Unknown product'}
                  </Text>
                  <Text style={[styles.adminDetailBarcode, theme === 'light' && styles.lightMutedText]}>
                    Barcode: {selectedSubmission.barcode}
                  </Text>
                  {selectedSubmission.brand && (
                    <Text style={[styles.adminDetailText, theme === 'light' && styles.lightMutedText]}>
                      Brand: {selectedSubmission.brand}
                    </Text>
                  )}
                  <Text style={[styles.adminDetailLabel, theme === 'light' && styles.lightText]}>
                    Ingredients
                  </Text>
                  <Text style={[styles.adminDetailIngredients, theme === 'light' && styles.lightText]}>
                    {selectedSubmission.ingredients || 'No ingredient list supplied.'}
                  </Text>
                  {selectedSubmission.imageUrl ? (
                    <Text style={[styles.adminDetailText, theme === 'light' && styles.lightMutedText]}>
                      Label image: {selectedSubmission.imageUrl}
                    </Text>
                  ) : null}
                  {selectedSubmission.status === 'pending' && (
                    <View style={styles.adminDecisionRow}>
                      <Pressable
                        style={styles.approveButton}
                        onPress={() => {
                          updateSubmission(selectedSubmission, 'approved');
                          setSelectedSubmissionId('');
                        }}
                      >
                        <Text style={styles.approveButtonText}>Approve & publish</Text>
                      </Pressable>
                      <Pressable
                        style={styles.rejectButton}
                        onPress={() => updateSubmission(selectedSubmission, 'rejected')}
                      >
                        <Text style={styles.rejectButtonText}>Reject</Text>
                      </Pressable>
                    </View>
                  )}
                </>
              ) : (
                <View style={styles.adminEmptyDetail}>
                  <Ionicons name="document-text-outline" size={42} color={colors.muted} />
                  <Text style={[styles.adminEmpty, theme === 'light' && styles.lightMutedText]}>
                    Select a submission to review its ingredients and details.
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {adminView === 'products' && (
          <View>
            <View style={[styles.adminPanel, theme === 'light' && styles.adminPanelLight]}>
              <View style={styles.adminPanelHeader}>
                <Text style={[styles.adminPanelTitle, theme === 'light' && styles.lightText]}>
                  {editingProductId ? 'Edit product' : 'Add product'}
                </Text>
              </View>
              <View style={styles.adminProductFormGrid}>
                <TextInput
                  value={productBarcode}
                  onChangeText={setProductBarcode}
                  placeholder="Barcode"
                  placeholderTextColor="#777C8E"
                  keyboardType="number-pad"
                  style={[styles.webInput, theme === 'light' && styles.manualInputLight]}
                />
                <TextInput
                  value={productName}
                  onChangeText={setProductName}
                  placeholder="Product name"
                  placeholderTextColor="#777C8E"
                  style={[styles.webInput, theme === 'light' && styles.manualInputLight]}
                />
                <TextInput
                  value={productBrand}
                  onChangeText={setProductBrand}
                  placeholder="Brand"
                  placeholderTextColor="#777C8E"
                  style={[styles.webInput, theme === 'light' && styles.manualInputLight]}
                />
              </View>
              <TextInput
                value={productIngredients}
                onChangeText={setProductIngredients}
                placeholder="Full ingredient list"
                placeholderTextColor="#777C8E"
                multiline
                style={[styles.webInput, styles.webTextarea, theme === 'light' && styles.manualInputLight]}
              />
              <View style={styles.statusButtons}>
                {(['halal', 'review', 'haram'] as const).map((status) => (
                  <Pressable
                    key={status}
                    style={[styles.statusButton, productStatus === status && styles.statusButtonActive]}
                    onPress={() => setProductStatus(status)}
                  >
                    <Text style={[styles.statusButtonText, productStatus === status && styles.statusButtonTextActive]}>
                      {status}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.adminDecisionRow}>
                <Pressable
                  style={styles.submitProductButton}
                  onPress={editingProductId ? saveEditedProduct : addProduct}
                >
                  <Ionicons name={editingProductId ? 'save-outline' : 'add'} size={20} color={colors.background} />
                  <Text style={styles.submitProductButtonText}>
                    {editingProductId ? 'Save changes' : 'Add product'}
                  </Text>
                </Pressable>
                {editingProductId && (
                  <Pressable
                    style={styles.rejectButton}
                    onPress={() => {
                      setEditingProductId('');
                      setProductBarcode('');
                      setProductName('');
                      setProductBrand('');
                      setProductIngredients('');
                      setProductStatus('review');
                    }}
                  >
                    <Text style={styles.rejectButtonText}>Cancel</Text>
                  </Pressable>
                )}
              </View>
            </View>

            <View style={[styles.adminPanel, theme === 'light' && styles.adminPanelLight]}>
              <View style={styles.adminTableHeader}>
                <Text style={[styles.adminPanelTitle, theme === 'light' && styles.lightText]}>
                  Global product database
                </Text>
                <View style={[styles.adminSearch, theme === 'light' && styles.adminSearchLight]}>
                  <Ionicons name="search" size={18} color={theme === 'light' ? '#607080' : colors.muted} />
                  <TextInput
                    value={productQuery}
                    onChangeText={setProductQuery}
                    placeholder="Search barcode, name, brand..."
                    placeholderTextColor="#777C8E"
                    style={[styles.adminSearchInput, theme === 'light' && styles.lightText]}
                  />
                </View>
              </View>
              {filteredProducts.map((product) => (
                <View key={product.id} style={[styles.adminProductRow, theme === 'light' && styles.adminProductRowLight]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.adminActivityTitle, theme === 'light' && styles.lightText]}>
                      {product.name}
                    </Text>
                    <Text style={[styles.adminActivityMeta, theme === 'light' && styles.lightMutedText]}>
                      {product.brand || 'Unknown brand'} · {product.barcode}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.adminStatusBadge,
                      product.status === 'halal' && styles.adminStatusApproved,
                      product.status === 'haram' && styles.adminStatusRejected,
                    ]}
                  >
                    {product.status}
                  </Text>
                  <Pressable style={styles.adminTableButton} onPress={() => beginEditProduct(product)}>
                    <Ionicons name="create-outline" size={18} color="#70A7FF" />
                  </Pressable>
                  <Pressable style={styles.adminTableButton} onPress={() => deleteProduct(product)}>
                    <Ionicons name="trash-outline" size={18} color="#FF7A86" />
                  </Pressable>
                </View>
              ))}
              {filteredProducts.length === 0 && (
                <Text style={[styles.adminEmpty, theme === 'light' && styles.lightMutedText]}>
                  No products match this search.
                </Text>
              )}
            </View>
          </View>
        )}

        {adminView === 'database' && (
          <View style={[styles.adminPanel, theme === 'light' && styles.adminPanelLight]}>
            <View style={styles.adminPanelHeader}>
              <Text style={[styles.adminPanelTitle, theme === 'light' && styles.lightText]}>
                Global database
              </Text>
              <Pressable style={styles.adminUpdateButton} onPress={updateGlobalDatabase}>
                <Ionicons name="cloud-upload-outline" size={18} color={colors.background} />
                <Text style={styles.adminUpdateButtonText}>Publish updates</Text>
              </Pressable>
            </View>
            <View style={styles.adminDatabaseGrid}>
              <View style={[styles.adminDatabaseCard, theme === 'light' && styles.adminDatabaseCardLight]}>
                <Text style={[styles.adminDatabaseValue, theme === 'light' && styles.lightText]}>{products.length}</Text>
                <Text style={[styles.adminDatabaseLabel, theme === 'light' && styles.lightMutedText]}>Published products</Text>
              </View>
              <View style={[styles.adminDatabaseCard, theme === 'light' && styles.adminDatabaseCardLight]}>
                <Text style={[styles.adminDatabaseValueSmall, theme === 'light' && styles.lightText]}>
                  {databaseMetadata.lastUpdatedAt
                    ? new Date(databaseMetadata.lastUpdatedAt).toLocaleString()
                    : 'Never'}
                </Text>
                <Text style={[styles.adminDatabaseLabel, theme === 'light' && styles.lightMutedText]}>Last update</Text>
              </View>
            </View>
            <View style={styles.adminDatabaseNotice}>
              <Ionicons name="information-circle-outline" size={20} color={colors.gold} />
              <Text style={[styles.adminDatabaseNoticeText, theme === 'light' && styles.lightMutedText]}>
                This demo publishes changes to the local browser/offline database. Production requires a shared server and authenticated API.
              </Text>
            </View>
          </View>
        )}

        {adminView === 'settings' && (
          <View style={[styles.adminPanel, theme === 'light' && styles.adminPanelLight]}>
            <Text style={[styles.adminPanelTitle, theme === 'light' && styles.lightText]}>
              Platform settings
            </Text>
            <View style={styles.adminToggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.adminToggleTitle, theme === 'light' && styles.lightText]}>
                  Accept product submissions
                </Text>
                <Text style={[styles.adminToggleSubtitle, theme === 'light' && styles.lightMutedText]}>
                  Allow users to submit missing products
                </Text>
              </View>
              <Pressable
                style={[styles.toggle, settings.submissionsEnabled && styles.toggleActive]}
                onPress={() => updateSettings({ ...settings, submissionsEnabled: !settings.submissionsEnabled })}
              >
                <View style={[styles.toggleKnob, settings.submissionsEnabled && styles.toggleKnobActive]} />
              </Pressable>
            </View>
            <Text style={styles.formLabel}>Website announcement</Text>
            <TextInput
              value={settings.announcement}
              onChangeText={(announcement) => updateSettings({ ...settings, announcement })}
              placeholder="Optional announcement..."
              placeholderTextColor="#777C8E"
              style={[styles.webInput, theme === 'light' && styles.manualInputLight]}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function SettingsScreen({
  theme,
  language,
  onThemeChange,
  onLanguageChange,
}: {
  theme: AppTheme;
  language: AppLanguage;
  onThemeChange: (theme: AppTheme) => void;
  onLanguageChange: (language: AppLanguage) => void;
}) {
  type SettingsView = 'main' | 'shopping' | 'offline' | 'allergies' | 'privacy' | 'feedback' | 'theme' | 'language' | 'sources';
  const [view, setView] = useState<SettingsView>('main');
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [shoppingName, setShoppingName] = useState('');
  const [allergySettings, setAllergySettings] = useState<AllergySettings>({ allergens: [] });
  const [offlineCache, setOfflineCache] = useState<ManagedProduct[]>([]);
  const [notificationEnabled, setNotificationEnabled] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    getShoppingList().then(setShopping);
    getAllergySettings().then(setAllergySettings);
    getOfflineCache().then(setOfflineCache);
  }, [view]);

  const enableNotifications = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Notifications', 'Push notifications require the iOS or Android app.');
      return;
    }
    if (!Device.isDevice) {
      Alert.alert(
        'Development build required',
        'Local notifications and remote push notifications are limited in Expo Go. Use a development build for full notification support.',
      );
      return;
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Notifications disabled', 'Notification permission was not granted.');
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'HalalScanner watchlist',
        body: 'Watchlist change notifications are ready.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        repeats: false,
      },
    });
    setNotificationEnabled(true);
  };

  const donate = () => {
    const url = process.env.EXPO_PUBLIC_DONATION_URL;
    if (url) Linking.openURL(url);
    else Alert.alert(translate(language, 'donationMissingTitle'), translate(language, 'donationMissingText'));
  };

  const menuItems = [
    ['color-palette', translate(language, 'appearance'), theme === 'light' ? translate(language, 'light') : translate(language, 'dark'), '#A88A38'],
    ['language', translate(language, 'language'), language === 'en' ? 'English' : language === 'ar' ? 'Arabic' : language === 'fr' ? 'French' : language === 'pt' ? 'Portuguese' : 'German', '#315F91'],
    ['cart', translate(language, 'shopping'), `${shopping.length} item${shopping.length === 1 ? '' : 's'}`, '#F08A6A'],
    ['download', translate(language, 'offline'), `${offlineCache.length} cached`, '#70A7FF'],
    ['flower', translate(language, 'allergens'), allergySettings.allergens.length ? `${allergySettings.allergens.length} active` : 'None selected', '#A98BE3'],
    ['notifications', translate(language, 'notifications'), notificationEnabled ? 'Enabled' : 'Tap to set up', '#55D6A8'],
  ] as const;

  const supportItems = [
    ['bug', translate(language, 'reportBug'), 'Report issues and bugs'],
    ['chatbox', translate(language, 'giveFeedback'), 'Share your experience'],
  ];

  const SettingRow = ({ icon, title, subtitle, color = '#8FA0B5', onPress }: { icon: string; title: string; subtitle: string; color?: string; onPress?: () => void }) => (
    <Pressable style={[styles.settingsRow, theme === 'light' && styles.settingsRowLight]} onPress={onPress}>
      <View style={[
        styles.settingIcon,
        theme === 'light' && styles.settingIconLight,
        { borderColor: `${color}55`, backgroundColor: theme === 'light' ? `${color}18` : `${color}20` },
      ]}>
        <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={22} color={color} />
      </View>
      <View style={styles.settingTextWrap}>
        <Text style={[styles.settingTitle, theme === 'light' && styles.settingTitleLight]}>{title}</Text>
        <Text style={[styles.settingSubtitle, theme === 'light' && styles.settingSubtitleLight]}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={22} color="#D8DAE3" />
    </Pressable>
  );

  const settingsHeader = (title: string) => (
    <View style={styles.settingsSubHeader}>
      <Pressable style={[styles.settingsBack, theme === 'light' && styles.settingsBackLight]} onPress={() => setView('main')}>
        <Ionicons name="chevron-back" size={22} color={theme === 'light' ? '#1A2333' : colors.text} />
      </Pressable>
      <Text style={[styles.settingsSubTitle, theme === 'light' && styles.settingsTitleLight]}>{title}</Text>
    </View>
  );

  if (view === 'theme') {
    return (
      <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
        {settingsHeader(translate(language, 'theme'))}
        {(['dark', 'light'] as AppTheme[]).map((option) => (
          <Pressable
            key={option}
            style={[
              styles.themeOption,
              theme === 'light' && styles.themeOptionLight,
              theme === option && styles.themeOptionActive,
              theme === 'light' && theme === option && styles.themeOptionActiveLight,
            ]}
            onPress={() => onThemeChange(option)}
          >
            <View style={[styles.themePreview, option === 'light' ? styles.themePreviewLight : styles.themePreviewDark]}>
              <View
                style={[
                  styles.themePreviewIcon,
                  option === 'light'
                    ? styles.themePreviewIconLight
                    : styles.themePreviewIconDark,
                ]}
              >
                <Ionicons
                  name={option === 'light' ? 'sunny' : 'moon'}
                  size={24}
                  color={option === 'light' ? '#8A6515' : '#BFC7D9'}
                />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingTitle, theme === 'light' && styles.settingTitleLight]}>{translate(language, option)}</Text>
              <Text style={[styles.settingSubtitle, theme === 'light' && styles.settingSubtitleLight]}>
                {option === 'dark' ? 'HalalScanner dark appearance' : 'HalalScanner light appearance'}
              </Text>
            </View>
            <Ionicons
              name={theme === option ? 'radio-button-on' : 'radio-button-off'}
              size={24}
              color={theme === option ? (theme === 'light' ? '#315F91' : colors.gold) : colors.muted}
            />
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  if (view === 'language') {
    const languages: { code: AppLanguage; name: string; native: string }[] = [
      { code: 'en', name: 'English', native: 'English' },
      { code: 'ar', name: 'Arabic', native: 'العربية' },
      { code: 'fr', name: 'French', native: 'Français' },
      { code: 'pt', name: 'Portuguese', native: 'Português' },
      { code: 'de', name: 'German', native: 'Deutsch' },
    ];
    return (
      <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
        {settingsHeader(translate(language, 'language'))}
        {languages.map((option) => (
          <Pressable
            key={option.code}
            style={[
              styles.themeOption,
              theme === 'light' && styles.themeOptionLight,
              language === option.code && styles.themeOptionActive,
              theme === 'light' && language === option.code && styles.themeOptionActiveLight,
            ]}
            onPress={() => onLanguageChange(option.code)}
          >
            <Text style={[styles.languageNative, theme === 'light' && styles.settingTitleLight]}>{option.native}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingSubtitle, theme === 'light' && styles.settingSubtitleLight]}>{option.name}</Text>
            </View>
            <Ionicons
              name={language === option.code ? 'radio-button-on' : 'radio-button-off'}
              size={24}
              color={language === option.code ? (theme === 'light' ? '#315F91' : colors.gold) : colors.muted}
            />
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  if (view === 'shopping') {
    const addItem = async () => {
      if (!shoppingName.trim()) return;
      const next = [
        ...shopping,
        { id: `${Date.now()}`, name: shoppingName.trim(), barcode: '', purchased: false },
      ];
      await saveShoppingList(next);
      setShopping(next);
      setShoppingName('');
    };
    const toggleItem = async (id: string) => {
      const next = shopping.map((item) => item.id === id ? { ...item, purchased: !item.purchased } : item);
      await saveShoppingList(next);
      setShopping(next);
    };
    const removePurchased = async () => {
      const next = shopping.filter((item) => !item.purchased);
      await saveShoppingList(next);
      setShopping(next);
    };
    return (
      <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
        {settingsHeader('Shopping List')}
        <View style={styles.shoppingAddRow}>
          <TextInput
            value={shoppingName}
            onChangeText={setShoppingName}
            placeholder="Add a product..."
            placeholderTextColor={theme === 'light' ? '#7B8795' : '#777C8E'}
            style={[styles.webInput, theme === 'light' && styles.manualInputLight, { flex: 1 }]}
          />
          <Pressable style={styles.shoppingAddButton} onPress={addItem}><Ionicons name="add" size={24} color={colors.background} /></Pressable>
        </View>
        {shopping.length === 0 ? (
          <Text style={[styles.adminEmpty, theme === 'light' && styles.lightMutedText]}>{translate(language, 'shoppingEmpty')}</Text>
        ) : shopping.map((item) => (
          <Pressable key={item.id} style={[styles.shoppingRow, theme === 'light' && styles.shoppingRowLight, item.purchased && styles.shoppingRowPurchased]} onPress={() => toggleItem(item.id)}>
            <Ionicons name={item.purchased ? 'checkbox' : 'square-outline'} size={24} color={item.purchased ? colors.gold : colors.muted} />
            <Text style={[styles.shoppingRowText, theme === 'light' && styles.lightText, item.purchased && styles.shoppingRowTextPurchased]}>{item.name}</Text>
          </Pressable>
        ))}
        {shopping.some((item) => item.purchased) && (
          <Pressable style={styles.clearSelectionCompact} onPress={removePurchased}>
            <Ionicons name="trash-outline" size={20} color="#FF7A86" />
            <Text style={styles.clearSelectionCompactText}>{translate(language, 'removePurchased')}</Text>
          </Pressable>
        )}
      </ScrollView>
    );
  }

  if (view === 'allergies') {
    const choices = ['Milk', 'Egg', 'Peanuts', 'Tree nuts', 'Soy', 'Wheat', 'Fish', 'Shellfish', 'Sesame'];
    const toggleAllergen = async (allergen: string) => {
      const next = allergySettings.allergens.includes(allergen)
        ? allergySettings.allergens.filter((item) => item !== allergen)
        : [...allergySettings.allergens, allergen];
      const updated = { allergens: next };
      await saveAllergySettings(updated);
      setAllergySettings(updated);
    };
    return (
      <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
        {settingsHeader('Allergens')}
        <Text style={[styles.settingsSubDescription, theme === 'light' && styles.lightMutedText]}>{translate(language, 'allergensText')}</Text>
        {choices.map((allergen) => (
          <Pressable key={allergen} style={[styles.allergenRow, theme === 'light' && styles.allergenRowLight, allergySettings.allergens.includes(allergen) && styles.allergenRowActive]} onPress={() => toggleAllergen(allergen)}>
            <View style={styles.allergenNameRow}>
              <View style={[styles.allergenIcon, theme === 'light' && styles.allergenIconLight]}>
                <Ionicons name="leaf-outline" size={18} color={allergySettings.allergens.includes(allergen) ? colors.gold : colors.muted} />
              </View>
              <Text style={[styles.allergenText, theme === 'light' && styles.lightText]}>{allergen}</Text>
            </View>
            <Ionicons
              name={allergySettings.allergens.includes(allergen) ? 'checkbox' : 'square-outline'}
              size={24}
              color={allergySettings.allergens.includes(allergen) ? (theme === 'light' ? '#315F91' : colors.gold) : colors.muted}
            />
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  if (view === 'offline') {
    const refreshCache = async () => {
      const cache = await getOfflineCache();
      setOfflineCache(cache);
    };
    return (
      <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
        {settingsHeader('Offline Data')}
        <View style={[styles.offlineCard, theme === 'light' && styles.offlineCardLight]}>
          <Ionicons name="cloud-download-outline" size={42} color="#70A7FF" />
          <Text style={styles.offlineNumber}>{offlineCache.length}</Text>
          <Text style={[styles.offlineTitle, theme === 'light' && styles.lightText]}>{translate(language, 'cachedProducts')}</Text>
          <Text style={[styles.offlineDescription, theme === 'light' && styles.lightMutedText]}>{translate(language, 'offlineDescription')}</Text>
          <Pressable style={styles.primaryButton} onPress={refreshCache}>
            <Text style={styles.primaryButtonText}>{translate(language, 'refreshCache')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  if (view === 'sources') {
    const sources = [
      {
        name: 'Open Food Facts',
        description: 'Food, ingredients, nutrition and product packaging data.',
        url: 'https://world.openfoodfacts.org',
        icon: 'nutrition',
        color: '#55D6A8',
      },
      {
        name: 'Open Products Facts',
        description: 'General product identity and metadata.',
        url: 'https://world.openproductsfacts.org',
        icon: 'cube',
        color: '#70A7FF',
      },
      {
        name: 'Open Beauty Facts',
        description: 'Cosmetic and beauty product ingredient records.',
        url: 'https://world.openbeautyfacts.org',
        icon: 'sparkles',
        color: '#A98BE3',
      },
      {
        name: 'Open Pet Food Facts',
        description: 'Pet food ingredient and nutrition records.',
        url: 'https://world.openpetfoodfacts.org',
        icon: 'paw',
        color: '#F08A6A',
      },
      {
        name: 'UPCitemdb',
        description: 'Metadata fallback used only when name or brand information is available.',
        url: 'https://www.upcitemdb.com',
        icon: 'barcode',
        color: '#A88A38',
      },
      {
        name: 'HalalScanner local rules',
        description: 'Hardcoded pork, alcohol, blood and doubtful-ingredient safeguards.',
        url: '',
        icon: 'shield-checkmark',
        color: '#315F91',
      },
      {
        name: 'Local device database',
        description: 'Saved scan history, watchlists, offline cache and administrator entries.',
        url: '',
        icon: 'phone-portrait',
        color: '#72E3C1',
      },
      {
        name: 'Optional configured API',
        description: 'A shared server catalog when EXPO_PUBLIC_API_BASE_URL is configured; otherwise this source is unavailable.',
        url: '',
        icon: 'cloud',
        color: '#315F91',
      },
    ];

    return (
      <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
        {settingsHeader('Data sources')}
        <Text style={[styles.settingsSubDescription, theme === 'light' && styles.lightMutedText]}>
          Product identity and ingredient evidence come from the sources below. A database match does not replace certification or complete ingredient verification.
        </Text>
        <View style={styles.dataSourceList}>
          {sources.map((source) => (
            <View
              key={source.name}
              style={[styles.dataSourceCard, theme === 'light' && styles.dataSourceCardLight]}
            >
              <View style={[styles.dataSourceIcon, { backgroundColor: `${source.color}20`, borderColor: `${source.color}55` }]}>
                <Ionicons name={source.icon as keyof typeof Ionicons.glyphMap} size={22} color={source.color} />
              </View>
              <View style={styles.settingTextWrap}>
                <Text style={[styles.settingTitle, theme === 'light' && styles.settingTitleLight]}>{source.name}</Text>
                <Text style={[styles.settingSubtitle, theme === 'light' && styles.settingSubtitleLight]}>{source.description}</Text>
              </View>
              {source.url ? (
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`Open ${source.name}`}
                  hitSlop={8}
                  onPress={() => Linking.openURL(source.url)}
                >
                  <Ionicons name="open-outline" size={21} color={theme === 'light' ? '#607080' : colors.muted} />
                </Pressable>
              ) : (
                <Ionicons name="lock-closed-outline" size={20} color={theme === 'light' ? '#607080' : colors.muted} />
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    );
  }

  if (view === 'privacy') {
    return (
      <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
        {settingsHeader('Privacy Policy')}
        <View style={[styles.privacyCard, theme === 'light' && styles.privacyCardLight]}>
          <View style={[styles.privacyIconTile, theme === 'light' && styles.privacyIconTileLight]}>
            <Ionicons name="shield-checkmark" size={30} color={theme === 'light' ? '#23836D' : '#72E3C1'} />
          </View>
          <Text style={[styles.privacyHeading, theme === 'light' && styles.lightText]}>{translate(language, 'dataOnDevice')}</Text>
          <Text style={[styles.privacyText, theme === 'light' && styles.lightMutedText]}>{translate(language, 'privacyText1')}</Text>
          <Text style={[styles.privacyHeading, theme === 'light' && styles.lightText]}>{translate(language, 'networkLookups')}</Text>
          <Text style={[styles.privacyText, theme === 'light' && styles.lightMutedText]}>{translate(language, 'privacyText2')}</Text>
          <Text style={[styles.privacyHeading, theme === 'light' && styles.lightText]}>{translate(language, 'noAccount')}</Text>
          <Text style={[styles.privacyText, theme === 'light' && styles.lightMutedText]}>{translate(language, 'privacyText3')}</Text>
          <Pressable
            style={[styles.settingsActionButton, theme === 'light' && styles.settingsActionButtonLight]}
            onPress={async () => {
              const data = await exportPersonalData();
              Alert.alert('Local data export', `${data.length} characters of personal data are available locally.`);
            }}
          >
            <Ionicons name="download-outline" size={20} color={theme === 'light' ? '#315F91' : colors.gold} />
            <Text style={[styles.settingsActionText, theme === 'light' && styles.settingsActionTextLight]}>Export local data summary</Text>
          </Pressable>
          <Pressable
            style={[styles.settingsActionButton, styles.settingsActionDanger]}
            onPress={async () => {
              await clearPersonalHistory();
              setShopping([]);
              setAllergySettings({ allergens: [] });
              Alert.alert('Personal preferences cleared', 'Watchlist, shopping list and allergens were cleared. Saved scan history was preserved.');
            }}
          >
            <Ionicons name="trash-outline" size={20} color="#FF7A86" />
            <Text style={[styles.settingsActionText, styles.settingsActionDangerText]}>Clear personal preferences</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  if (view === 'feedback') {
    return (
      <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
        {settingsHeader('Feedback')}
        <Text style={[styles.settingsSubDescription, theme === 'light' && styles.lightMutedText]}>{translate(language, 'feedbackText')}</Text>
        <TextInput value={feedback} onChangeText={setFeedback} placeholder={translate(language, 'feedbackPlaceholder')} placeholderTextColor="#777C8E" multiline style={[styles.webInput, theme === 'light' && styles.manualInputLight, styles.webTextarea]} />
        <Pressable style={styles.submitProductButton} onPress={async () => {
          if (!feedback.trim()) return;
          await AsyncStorage.setItem('halalscanner:feedback-draft', feedback.trim());
          setFeedback('');
          Alert.alert(translate(language, 'feedbackSavedTitle'), translate(language, 'feedbackSavedText'));
        }}>
          <Ionicons name="chatbubble-outline" size={20} color={colors.background} />
          <Text style={styles.submitProductButtonText}>{translate(language, 'saveFeedback')}</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.settingsContent, theme === 'light' && styles.settingsContentLight]}>
      <Text style={[styles.settingsTitle, theme === 'light' && styles.settingsTitleLight]}>{translate(language, 'settings')}</Text>

      <View style={[styles.profileCard, theme === 'light' && styles.profileCardLight]}>
        <View style={styles.profileAvatar}>
          <Ionicons name="person" size={38} color={colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.profileName, theme === 'light' && styles.profileNameLight]}>
            HalalScanner
          </Text>
          <Text style={[styles.profileRole, theme === 'light' && styles.profileRoleLight]}>
            Your personal halal shopping companion
          </Text>
          <View style={[styles.freeBadge, theme === 'light' && styles.freeBadgeLight]}>
            <Ionicons name="shield-checkmark" size={13} color={colors.orange} />
            <Text style={styles.freeBadgeText}> {translate(language, 'free')}</Text>
          </View>
        </View>
        <View style={[styles.profileStatus, theme === 'light' && styles.profileStatusLight]}>
          <Ionicons name="checkmark" size={16} color={theme === 'light' ? '#23836D' : '#72E3C1'} />
        </View>
      </View>

      <View style={[styles.supportCard, theme === 'light' && styles.supportCardLight]}>
        <View style={styles.supportHeader}>
          <View style={[styles.supportIcon, theme === 'light' && styles.supportIconLight]}>
            <Ionicons name="heart" size={25} color="#F08A6A" />
          </View>
          <View>
            <Text style={[styles.supportTitle, theme === 'light' && styles.profileNameLight]}>{translate(language, 'supportProject')}</Text>
            <Text style={[styles.supportSubtitle, theme === 'light' && styles.profileRoleLight]}>{translate(language, 'supportProjectText')}</Text>
          </View>
        </View>
        <Text style={[styles.donationText, theme === 'light' && styles.profileRoleLight]}>{translate(language, 'supportDescription')}</Text>
        <Pressable style={styles.donateButton} onPress={donate}>
          <Ionicons name="heart" size={23} color={colors.background} />
          <Text style={styles.donateButtonText}>{translate(language, 'makeDonation')}</Text>
        </Pressable>
      </View>

      <Text style={[styles.settingsSection, theme === 'light' && styles.profileRoleLight]}>{translate(language, 'preference')}</Text>
      <View style={styles.settingsGroup}>
      {menuItems.map(([icon, title, subtitle, color]) => (
        <SettingRow
          key={title}
          icon={icon}
          title={title}
          subtitle={subtitle}
          color={color}
          onPress={() => {
            if (title === 'Appearance' || title === translate(language, 'appearance')) setView('theme');
            else if (title === 'Language' || title === translate(language, 'language')) setView('language');
            else if (title === 'Shopping List' || title === translate(language, 'shopping')) setView('shopping');
            else if (title === 'Offline Data' || title === translate(language, 'offline')) setView('offline');
            else if (title === 'Setup allergens' || title === translate(language, 'allergens')) setView('allergies');
            else if (title === 'Notifications' || title === translate(language, 'notifications')) enableNotifications();
          }}
        />
      ))}
      </View>

      <Text style={[styles.settingsSection, theme === 'light' && styles.profileRoleLight]}>{translate(language, 'support')}</Text>
      <View style={styles.settingsGroup}>
      {supportItems.map(([icon, title, subtitle]) => (
        <SettingRow
          key={title}
          icon={icon}
          title={title}
          subtitle={subtitle}
          onPress={() => setView('feedback')}
        />
      ))}
      </View>

      <Text style={[styles.settingsSection, theme === 'light' && styles.profileRoleLight]}>{translate(language, 'application')}</Text>
      <View style={styles.settingsGroup}>
        <SettingRow icon="phone-portrait" title={translate(language, 'compatibility')} subtitle="iPhone, iPad and Android" color="#70A7FF" />
        <SettingRow icon="person" title={translate(language, 'developer')} subtitle="Essid Solutions" color="#A98BE3" />
        <SettingRow
          icon="server"
          title="Data sources"
          subtitle="Open databases and local rules"
          color="#55D6A8"
          onPress={() => setView('sources')}
        />
        <SettingRow icon="hand-left" title={translate(language, 'privacyPolicy')} subtitle="View privacy details" color="#55D6A8" onPress={() => setView('privacy')} />
        <SettingRow icon="pricetag" title="Version" subtitle="1.2.3" color="#A88A38" />
        <SettingRow icon="lock-closed" title={translate(language, 'subscription')} subtitle={translate(language, 'free')} color="#F08A6A" />
      </View>
    </ScrollView>
  );
}

function WebProductSearch() {
  const { theme, language } = useAppearance();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<ProductSearchItem[]>([]);
  const [error, setError] = useState('');
  const [canSubmitQuery, setCanSubmitQuery] = useState(false);

  const runSearch = async () => {
    const clean = query.trim();
    if (!clean) return;
    setLoading(true);
    setSearched(true);
    setError('');
    setResults([]);
    setCanSubmitQuery(false);
    try {
      const items = await searchProducts(clean);
      setResults(items);
      if (items.length === 0 && /^[0-9]{8,14}$/.test(clean)) setCanSubmitQuery(true);
    } catch {
      setError(translate(language, 'searchError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={[
        styles.webPageScroll,
        theme === 'light' ? styles.lightScreen : undefined,
      ]}
      contentContainerStyle={styles.webSearchContent}
    >
      <View style={styles.webSearchHero}>
        <Text style={[styles.websiteSectionKicker, theme === 'light' && styles.lightGoldText]}>
          {translate(language, 'productSearch')}
        </Text>
        <Text style={[styles.webSearchTitle, theme === 'light' && styles.lightText]}>
          {translate(language, 'findProduct')}
        </Text>
        <View style={[styles.webSearchBar, theme === 'light' && styles.webSearchBarLight]}>
          <Ionicons name="search" size={22} color={theme === 'light' ? '#607080' : colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={runSearch}
            returnKeyType="search"
            placeholder={translate(language, 'searchPlaceholderFull')}
            placeholderTextColor="#8D94A3"
            style={[styles.webSearchInput, theme === 'light' && styles.lightText]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={translate(language, 'search')}
            style={styles.webSearchButton}
            onPress={runSearch}
          >
            <Text style={styles.webSearchButtonText}>{translate(language, 'search')}</Text>
          </Pressable>
        </View>
      </View>

      {loading && (
        <View style={[styles.webSearchState, theme === 'light' && styles.webSearchStateLight]}>
          <ActivityIndicator size="large" color={colors.gold} />
          <Text style={[styles.webSearchStateText, theme === 'light' && styles.lightMutedText]}>
            {translate(language, 'searching')}
          </Text>
        </View>
      )}

      {!loading && error ? (
        <View style={[styles.webSearchState, theme === 'light' && styles.webSearchStateLight]}>
          <Ionicons name="cloud-offline-outline" size={40} color={colors.orange} />
          <Text style={[styles.webSearchStateText, theme === 'light' && styles.lightText]}>{error}</Text>
        </View>
      ) : null}

      {!loading && searched && !error && results.length === 0 ? (
        <View style={[styles.webSearchState, theme === 'light' && styles.webSearchStateLight]}>
          <Ionicons name="cube-outline" size={42} color={colors.muted} />
          <Text style={[styles.webSearchStateTitle, theme === 'light' && styles.lightText]}>
            {translate(language, 'noResults')}
          </Text>
          <Text style={[styles.webSearchStateText, theme === 'light' && styles.lightMutedText]}>
            {translate(language, 'noResultsText')}
          </Text>
          {canSubmitQuery && (
            <Pressable
              style={[styles.webSearchSubmitButton, theme === 'light' && styles.webSearchSubmitButtonLight]}
              onPress={() => {
                if (Platform.OS === 'web') {
                  const browserStorage = (globalThis as typeof globalThis & {
                    sessionStorage?: { setItem: (key: string, value: string) => void };
                  }).sessionStorage;
                  browserStorage?.setItem('halalscanner:pending-barcode', query.trim());
                  const browserWindow = (globalThis as typeof globalThis & {
                    location?: { hash: string };
                  }).location;
                  if (browserWindow) browserWindow.hash = '#submit';
                }
              }}
            >
              <Text style={styles.webSearchButtonText}>{translate(language, 'submitProductCheck')}</Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {results.length > 0 && (
        <View style={styles.webSearchResults}>
          <Text style={[styles.webSearchResultsTitle, theme === 'light' && styles.lightText]}>
            {results.length} {translate(language, 'results')}
          </Text>
          <View style={styles.webSearchGrid}>
            {results.map((item) => {
              const cardStatus: keyof typeof statusConfig =
                item.barcode === '5601312180692'
                  ? 'haram'
                  : item.status in statusConfig
                    ? item.status as keyof typeof statusConfig
                    : 'review';
              return (
                <View key={item.barcode} style={[styles.webSearchCard, theme === 'light' && styles.webSearchCardLight]}>
                <View style={styles.webSearchImage}>
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.webSearchImageContent}
                      resizeMode="contain"
                    />
                  ) : (
                    <MaterialCommunityIcons name="package-variant" size={48} color="#8D94A3" />
                  )}
                </View>
                <View style={[styles.statusPill, styles.webSearchStatus]}>
                  <Text style={[styles.statusPillText, { color: statusConfig[cardStatus].color }]}>
                    {statusConfig[cardStatus].symbol} {statusConfig[cardStatus].label}
                  </Text>
                </View>
                <Text style={[styles.webSearchCardTitle, theme === 'light' && styles.lightText]} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={[styles.webSearchCardBrand, theme === 'light' && styles.lightMutedText]} numberOfLines={1}>
                  {item.brands.join(', ') || translate(language, 'unknownBrand')}
                </Text>
                <Text style={[styles.webSearchBarcode, theme === 'light' && styles.lightMutedText]}>
                  {item.barcode}
                </Text>
                {item.ingredients ? (
                  <Text
                    style={[styles.webSearchIngredients, theme === 'light' && styles.lightMutedText]}
                    numberOfLines={3}
                  >
                    {item.ingredients}
                  </Text>
                ) : (
                  <Text style={[styles.webSearchIngredients, theme === 'light' && styles.lightMutedText]}>
                    {translate(language, 'ingredientsUnavailable')}
                  </Text>
                )}
                {(item.reasons || []).slice(0, 2).map((reason) => (
                  <Text
                    key={reason}
                    style={[styles.webSearchReason, theme === 'light' && styles.lightMutedText]}
                  >
                    • {reason}
                  </Text>
                ))}
                {(item.explanations || item.explanation) ? (
                  <Text style={[styles.webSearchExplanation, theme === 'light' && styles.lightText]}>
                    {item.explanations
                      ? item.explanations[
                          language === 'ar'
                            ? 'ar'
                            : language === 'fr'
                              ? 'fr'
                              : language === 'pt'
                                ? 'pt'
                                : language === 'de'
                                  ? 'de'
                                  : 'en'
                        ]
                      : item.explanation}
                  </Text>
                ) : null}
                {item.matchedTerms && item.matchedTerms.length > 0 ? (
                  <Text style={[styles.webSearchMatched, theme === 'light' && styles.lightMutedText]}>
                    Matched: {item.matchedTerms.join(', ')}
                  </Text>
                ) : null}
                {item.certainty ? (
                  <Text style={styles.webSearchCertainty}>
                    {item.certainty === 'verified'
                      ? 'Verified rule'
                      : item.certainty === 'high'
                        ? 'High-confidence match'
                        : 'Review required'}
                  </Text>
                ) : null}
              </View>
              );
            })}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

function WebsiteHeader({
  active,
  onNavigate,
  onThemeChange,
  onLanguageChange,
}: {
  active: Tab;
  onNavigate: (tab: Tab) => void;
  onThemeChange: (theme: AppTheme) => void;
  onLanguageChange: (language: AppLanguage) => void;
}) {
  const { theme, language } = useAppearance();
  const { width: viewportWidth } = useWindowDimensions();
  const compactHeader = viewportWidth < 760;
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  useEffect(() => {
    setLanguageMenuOpen(false);
    setMobileMenuOpen(false);
  }, [active]);
  const navItems: { label: string; tab: Tab }[] = [
    { label: translate(language, 'home'), tab: 'landing' },
    { label: translate(language, 'search'), tab: 'search' },
    { label: 'How it works', tab: 'landing' },
    { label: translate(language, 'submitProduct'), tab: 'submit' },
  ];

  return (
    <View
      style={[
        styles.websiteHeader,
        compactHeader && styles.websiteHeaderMobile,
        theme === 'light' && styles.websiteHeaderLight,
      ]}
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="HalalScanner home"
        style={styles.websiteBrand}
        onPress={() => onNavigate('landing')}
      >
        <View style={styles.websiteBrandIcon}>
          <Ionicons name="shield-checkmark" size={22} color={colors.background} />
        </View>
        <Text style={[styles.websiteBrandText, theme === 'light' && styles.websiteBrandTextLight]}>
          HalalScanner
        </Text>
      </Pressable>
      <View style={[styles.websiteNav, compactHeader && styles.websiteNavMobileHidden]}>
        {navItems.map((item) => (
          <Pressable key={item.label} style={styles.websiteNavItem} onPress={() => onNavigate(item.tab)}>
            <Text
              style={[
                styles.websiteNavText,
                theme === 'light' && styles.websiteNavTextLight,
                item.tab === active &&
                  (item.tab !== 'landing' || item.label === translate(language, 'home')) &&
                  (theme === 'light' ? styles.websiteNavTextActiveLight : styles.websiteNavTextActive),
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.websiteHeaderActions}>
        <Pressable
          accessibilityLabel={translate(language, 'theme')}
          style={[styles.websiteIconButton, theme === 'light' && styles.websiteIconButtonLight]}
          onPress={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}
        >
          <Ionicons name={theme === 'light' ? 'moon-outline' : 'sunny-outline'} size={18} color={theme === 'light' ? '#315F91' : colors.gold} />
        </Pressable>
        <View style={styles.websiteLanguageWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={translate(language, 'language')}
            style={[
              styles.websiteLanguageButton,
              theme === 'light' && styles.websiteLanguageButtonLight,
              languageMenuOpen && styles.websiteLanguageButtonActive,
            ]}
            onPress={() => setLanguageMenuOpen((open) => !open)}
          >
            <Text style={[styles.websiteLanguageCode, theme === 'light' && styles.lightText]}>
              {language.toUpperCase()}
            </Text>
            <Ionicons
              name={languageMenuOpen ? 'chevron-up' : 'chevron-down'}
              size={13}
              color={theme === 'light' ? '#607080' : colors.muted}
            />
          </Pressable>
          {languageMenuOpen && (
            <View style={[
              styles.websiteLanguageMenu,
              theme === 'light' && styles.websiteLanguageMenuLight,
            ]}>
              {([
                ['en', 'English'],
                ['ar', 'العربية'],
                ['fr', 'Français'],
                ['pt', 'Português'],
                ['de', 'Deutsch'],
              ] as [AppLanguage, string][]).map(([code, label]) => (
                <Pressable
                  key={code}
                  style={[
                    styles.websiteLanguageOption,
                    language === code && styles.websiteLanguageOptionActive,
                  ]}
                  onPress={() => {
                    onLanguageChange(code);
                    setLanguageMenuOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.websiteLanguageOptionText,
                      theme === 'light' && styles.lightText,
                      language === code && styles.websiteLanguageOptionTextActive,
                    ]}
                  >
                    {label}
                  </Text>
                  {language === code && (
                    <Ionicons name="checkmark" size={14} color={theme === 'light' ? '#315F91' : colors.gold} />
                  )}
                </Pressable>
              ))}
            </View>
          )}
        </View>
        {!compactHeader && (
          <Pressable style={styles.websiteAdminLink} onPress={() => onNavigate('admin')}>
          <Text style={[styles.websiteAdminLinkText, theme === 'light' && styles.websiteAdminLinkTextLight]}>{translate(language, 'admin')}</Text>
          </Pressable>
        )}
        {!compactHeader && (
          <Pressable style={styles.websiteDownloadButton} onPress={() => onNavigate('landing')}>
          <Ionicons name="download-outline" size={17} color={colors.background} />
          <Text style={styles.websiteDownloadButtonText}>{translate(language, 'downloadApp')}</Text>
          </Pressable>
        )}
        {compactHeader && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open navigation menu"
            accessibilityState={{ expanded: mobileMenuOpen }}
            style={[
              styles.websiteIconButton,
              theme === 'light' && styles.websiteIconButtonLight,
            ]}
            onPress={() => setMobileMenuOpen((open) => !open)}
          >
            <Ionicons
              name={mobileMenuOpen ? 'close' : 'menu'}
              size={19}
              color={theme === 'light' ? '#315F91' : colors.gold}
            />
          </Pressable>
        )}
      </View>
      {compactHeader && mobileMenuOpen && (
        <View
          style={[
            styles.websiteMobileMenu,
            theme === 'light' && styles.websiteMobileMenuLight,
          ]}
        >
          {navItems.map((item) => (
            <Pressable
              key={`mobile-${item.label}`}
              accessibilityRole="button"
              style={[
                styles.websiteMobileMenuItem,
                item.tab === active &&
                  (item.tab !== 'landing' || item.label === translate(language, 'home')) &&
                  styles.websiteMobileMenuItemActive,
              ]}
              onPress={() => {
                setMobileMenuOpen(false);
                onNavigate(item.tab);
              }}
            >
              <Text
                style={[
                  styles.websiteMobileMenuText,
                  theme === 'light' && styles.lightText,
                  item.tab === active &&
                    (item.tab !== 'landing' || item.label === translate(language, 'home')) &&
                    styles.websiteMobileMenuTextActive,
                ]}
              >
                {item.label}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={item.tab === active ? colors.gold : theme === 'light' ? '#607080' : colors.muted}
              />
            </Pressable>
          ))}
          <Pressable
            style={styles.websiteMobileMenuItem}
            onPress={() => {
              setMobileMenuOpen(false);
              onNavigate('admin');
            }}
          >
            <Text style={[styles.websiteMobileMenuText, theme === 'light' && styles.lightText]}>
              {translate(language, 'admin')}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={theme === 'light' ? '#607080' : colors.muted} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

function WebsiteLanding({
  onNavigate,
  theme,
  onThemeChange,
  onLanguageChange,
}: {
  onNavigate: (tab: Tab) => void;
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  onLanguageChange: (language: AppLanguage) => void;
}) {
  const { language } = useAppearance();
  const iosUrl = process.env.EXPO_PUBLIC_APP_STORE_URL;
  const androidUrl = process.env.EXPO_PUBLIC_GOOGLE_PLAY_URL;
  const openStore = (platform: 'ios' | 'android') => {
    const url = platform === 'ios' ? iosUrl : androidUrl;
    if (url) Linking.openURL(url);
    else Alert.alert('Coming soon', `${platform === 'ios' ? 'The App Store' : 'Google Play'} link has not been configured yet.`);
  };

  const features = [
    ['scan-outline', 'Barcode scanning', 'Scan packaged products and retrieve ingredient and nutrition information.'],
    ['shield-checkmark-outline', 'Halal guidance', 'See preliminary halal, mushbooh, and needs-review signals.'],
    ['git-compare-outline', 'Product comparison', 'Compare nutrition and ingredient concerns side by side.'],
    ['cloud-offline-outline', 'Offline-ready', 'Keep recent records available and improve access without a connection.'],
  ];

  return (
    <ScrollView
      style={[
        styles.websitePage,
        styles.webPageScroll,
        theme === 'light' && styles.websitePageLight,
      ]}
      contentContainerStyle={styles.websitePageContent}
    >
      <WebsiteHeader
        key="search-header"
        active="landing"
        onNavigate={onNavigate}
        onThemeChange={onThemeChange}
        onLanguageChange={onLanguageChange}
      />

      <View style={styles.websiteHero}>
        <View style={styles.websiteHeroText}>
          <View style={styles.websiteEyebrow}>
            <View style={styles.websiteEyebrowDot} />
            <Text style={styles.websiteEyebrowText}>{translate(language, 'freeShopping')}</Text>
          </View>
          <Text style={[styles.websiteHeroTitle, theme === 'light' && styles.websiteHeroTitleLight]}>
            {translate(language, 'heroTitle')}
          </Text>
          <Text style={[styles.websiteHeroSubtitle, theme === 'light' && styles.websiteHeroSubtitleLight]}>
            {translate(language, 'heroSubtitle')}
          </Text>
          <View style={styles.websiteHeroActions}>
            <Pressable style={styles.websitePrimaryCTA} onPress={() => openStore('ios')}>
              <Ionicons name="logo-apple" size={23} color={colors.background} />
              <View>
                <Text style={styles.storeButtonSmall}>{translate(language, 'downloadOn')}</Text>
                <Text style={styles.storeButtonLarge}>App Store</Text>
              </View>
            </Pressable>
            <Pressable style={[styles.websiteSecondaryCTA, theme === 'light' && styles.websiteSecondaryCTALight]} onPress={() => openStore('android')}>
              <Ionicons name="logo-google-playstore" size={21} color={colors.gold} />
              <View>
                <Text style={[styles.storeButtonSmallDark, theme === 'light' && styles.storeButtonSmallLight]}>{translate(language, 'getItOn')}</Text>
                <Text style={[styles.storeButtonLargeDark, theme === 'light' && styles.storeButtonLargeLight]}>Google Play</Text>
              </View>
            </Pressable>
          </View>
          <View style={styles.websiteTrustRow}>
            <View style={styles.websiteTrustItem}><Ionicons name="checkmark-circle" size={18} color={colors.green} /><Text style={[styles.websiteTrustText, theme === 'light' && styles.websiteTrustTextLight]}>{translate(language, 'freeToUse')}</Text></View>
            <View style={styles.websiteTrustItem}><Ionicons name="server-outline" size={18} color={colors.green} /><Text style={[styles.websiteTrustText, theme === 'light' && styles.websiteTrustTextLight]}>{translate(language, 'openDatabases')}</Text></View>
            <View style={styles.websiteTrustItem}><Ionicons name="heart-outline" size={18} color={colors.green} /><Text style={[styles.websiteTrustText, theme === 'light' && styles.websiteTrustTextLight]}>{translate(language, 'supportDescription')}</Text></View>
          </View>
        </View>

        <View style={styles.websitePhonePreview}>
          <View style={styles.websitePhoneTop}>
            <View style={styles.websitePhoneCamera} />
            <Text style={styles.websitePhoneTime}>10:56</Text>
          </View>
          <View style={styles.websiteScannerCard}>
            <View style={styles.websiteScannerTopLine}>
              <Text style={styles.websiteScannerLabel}>BARCODE SCAN</Text>
              <Ionicons name="scan" size={28} color={colors.gold} />
            </View>
            <View style={styles.websiteScannerFrame}>
              <View style={styles.websiteScannerCornerOne} />
              <View style={styles.websiteScannerCornerTwo} />
              <View style={styles.websiteScannerLine} />
            </View>
          </View>
          <View style={styles.websiteProductResult}>
            <View style={styles.websiteResultStatus}><Text style={styles.websiteResultStatusText}>✓ Needs review</Text></View>
            <Text style={styles.websiteResultName}>Product ingredients</Text>
            <Text style={styles.websiteResultMeta}>Check certification and source</Text>
          </View>
        </View>
      </View>

      <View style={[styles.websiteMetrics, theme === 'light' && styles.websiteMetricsLight]}>
        {[
          ['1', 'Universal barcode lookup'],
          ['5+', 'Open and local data sources'],
          ['100%', 'Free core experience'],
        ].map(([value, label]) => (
          <View key={label} style={styles.websiteMetric}>
            <Text style={styles.websiteMetricValue}>{value}</Text>
            <Text style={[styles.websiteMetricLabel, theme === 'light' && styles.websiteMetricLabelLight]}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.websiteSection}>
        <Text style={styles.websiteSectionKicker}>{translate(language, 'howItWorks')}</Text>
        <Text style={[styles.websiteSectionTitle, theme === 'light' && styles.websiteSectionTitleLight]}>
          {translate(language, 'heroSectionTitle')}
        </Text>
        <View style={styles.websiteFeatureGrid}>
          {features.map(([icon, title, text]) => (
            <View key={title} style={[styles.websiteFeatureCard, theme === 'light' && styles.websiteFeatureCardLight]}>
              <View style={[styles.websiteFeatureIcon, theme === 'light' && styles.websiteFeatureIconLight]}>
                <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={26} color={colors.gold} />
              </View>
              <Text style={[styles.websiteFeatureTitle, theme === 'light' && styles.websiteFeatureTitleLight]}>{title}</Text>
              <Text style={[styles.websiteFeatureText, theme === 'light' && styles.websiteFeatureTextLight]}>{text}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.websiteSubmitBanner, theme === 'light' && styles.websiteSubmitBannerLight]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.websiteSectionKicker}>{translate(language, 'cannotFind')}</Text>
          <Text style={[styles.websiteSubmitTitle, theme === 'light' && styles.websiteSubmitTitleLight]}>{translate(language, 'submitForReviewBanner')}</Text>
          <Text style={[styles.websiteSubmitText, theme === 'light' && styles.websiteSubmitTextLight]}>
            {translate(language, 'submitBannerText')}
          </Text>
        </View>
        <Pressable style={styles.websiteSubmitCTA} onPress={() => onNavigate('submit')}>
          <Ionicons name="paper-plane" size={19} color={colors.background} />
          <Text style={styles.websiteSubmitCTAText}>{translate(language, 'submitProduct')}</Text>
        </Pressable>
      </View>

      <View style={[styles.websiteFooter, theme === 'light' && styles.websiteFooterLight]}>
        <View>
          <Text style={[styles.websiteFooterBrand, theme === 'light' && styles.websiteFooterBrandLight]}>HalalScanner</Text>
          <Text style={[styles.websiteFooterText, theme === 'light' && styles.websiteFooterTextLight]}>A free, open-data product review companion.</Text>
        </View>
        <View style={styles.websiteFooterLinks}>
          <Pressable onPress={() => onNavigate('submit')}><Text style={[styles.websiteFooterLink, theme === 'light' && styles.websiteFooterLinkLight]}>Submit product</Text></Pressable>
          <Pressable onPress={() => onNavigate('admin')}><Text style={[styles.websiteFooterLink, theme === 'light' && styles.websiteFooterLinkLight]}>Admin</Text></Pressable>
          <Pressable onPress={() => Linking.openURL('https://world.openfoodfacts.org')}><Text style={[styles.websiteFooterLink, theme === 'light' && styles.websiteFooterLinkLight]}>Open Food Facts</Text></Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

export default function App() {
  const getInitialWebTab = (): Tab => {
    if (Platform.OS !== 'web') return 'home';
    const locationLike = (globalThis as typeof globalThis & {
      location?: { hash?: string };
    }).location;
    if (locationLike?.hash === '#admin') return 'admin';
    if (locationLike?.hash === '#submit') return 'submit';
    if (locationLike?.hash === '#search') return 'search';
    return 'landing';
  };
  const [tab, setTab] = useState<Tab>(getInitialWebTab);
  const [theme, setTheme] = useState<AppTheme>('dark');
  const [language, setLanguage] = useState<AppLanguage>('en');

  useEffect(() => {
    getAppearancePreferences().then((preferences) => {
      setTheme(preferences.theme);
      setLanguage(preferences.language);
      applyLanguageDirection(preferences.language);
    });
  }, []);

  const updateTheme = (nextTheme: AppTheme) => {
    setTheme(nextTheme);
    saveAppearancePreferences({ theme: nextTheme, language });
  };

  const updateLanguage = (nextLanguage: AppLanguage) => {
    setLanguage(nextLanguage);
    applyLanguageDirection(nextLanguage);
    saveAppearancePreferences({ theme, language: nextLanguage });
  };

  const navigate = (nextTab: Tab) => {
    setTab(nextTab);
    if (Platform.OS === 'web') {
      const hash =
        nextTab === 'admin'
          ? '#admin'
          : nextTab === 'submit'
            ? '#submit'
            : nextTab === 'search'
              ? '#search'
              : '';
      const locationLike = (globalThis as typeof globalThis & {
        history?: { replaceState: (data: unknown, unused: string, url: string) => void };
        location?: { pathname?: string };
      }).location;
      const pathname = locationLike?.pathname || '/';
      const historyLike = (globalThis as typeof globalThis & {
        history?: { replaceState: (data: unknown, unused: string, url: string) => void };
      }).history;
      historyLike?.replaceState(null, '', `${pathname}${hash}`);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const documentLike = (globalThis as typeof globalThis & {
      document?: {
        documentElement?: { style: { height: string } };
        body?: { style: { height: string; margin: string } };
      };
    }).document;
    if (documentLike?.documentElement) documentLike.documentElement.style.height = '100%';
    if (documentLike?.body) {
      documentLike.body.style.height = '100%';
      documentLike.body.style.margin = '0';
      documentLike.body.style.overflow = 'hidden';
    }
    const locationLike = (globalThis as typeof globalThis & {
      location?: { hash?: string };
    }).location;
    const onHashChange = () => {
      if (locationLike?.hash === '#admin') setTab('admin');
      else if (locationLike?.hash === '#submit') setTab('submit');
      else if (locationLike?.hash === '#search') setTab('search');
      else setTab('landing');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }
    };
    const eventTarget = globalThis as typeof globalThis & {
      addEventListener?: (type: string, listener: () => void) => void;
      removeEventListener?: (type: string, listener: () => void) => void;
    };
    eventTarget.addEventListener?.('hashchange', onHashChange);
    return () => eventTarget.removeEventListener?.('hashchange', onHashChange);
  }, []);

  if (Platform.OS === 'web') {
    return (
      <AppearanceContext.Provider value={{ theme, language }}>
        <SafeAreaProvider>
          <SafeAreaView
            style={[
              styles.safeArea,
              theme === 'light' && styles.safeAreaLight,
              language === 'ar' && styles.rtlRoot,
            ]}
            edges={['top', 'left', 'right']}
          >
          <StatusBar style={theme === 'light' ? 'dark' : 'light'} />
          {tab === 'landing' && (
            <WebsiteLanding
              key="landing"
              onNavigate={navigate}
              theme={theme}
              onThemeChange={updateTheme}
              onLanguageChange={updateLanguage}
            />
          )}
          {tab === 'search' && (
            <>
              <WebsiteHeader
                active="search"
                onNavigate={navigate}
                onThemeChange={updateTheme}
                onLanguageChange={updateLanguage}
              />
              <WebProductSearch key="search-page" />
            </>
          )}
          {tab === 'submit' && (
            <>
              <WebsiteHeader
                active="submit"
                onNavigate={navigate}
                onThemeChange={updateTheme}
                onLanguageChange={updateLanguage}
              />
              <SubmitProductScreen />
            </>
          )}
          {tab === 'admin' && (
            <>
              <WebsiteHeader
                active="admin"
                onNavigate={navigate}
                onThemeChange={updateTheme}
                onLanguageChange={updateLanguage}
              />
              <AdminScreen />
            </>
          )}
          </SafeAreaView>
        </SafeAreaProvider>
      </AppearanceContext.Provider>
    );
  }

  return (
    <AppearanceContext.Provider value={{ theme, language }}>
      <SafeAreaProvider>
        <SafeAreaView
          style={[
            styles.safeArea,
            theme === 'light' && styles.safeAreaLight,
            language === 'ar' && styles.rtlRoot,
          ]}
          edges={['top', 'left', 'right']}
        >
        <StatusBar style={theme === 'light' ? 'dark' : 'light'} />
        {tab === 'home' && <><TopBar /><HomeScreen /></>}
        {tab === 'scan' && <ScanScreen />}
        {tab === 'submit' && <><TopBar title="Submit Product" /><SubmitProductScreen /></>}
        {tab === 'admin' && <><TopBar title="Administration" /><AdminScreen /></>}
        {tab === 'compare' && <><TopBar /><CompareScreen /></>}
        {tab === 'watchlist' && <><TopBar /><WatchlistScreen /></>}
        {tab === 'settings' && (
          <SettingsScreen
            theme={theme}
            language={language}
            onThemeChange={updateTheme}
            onLanguageChange={updateLanguage}
          />
        )}
        <BottomNav tab={tab} setTab={setTab} language={language} theme={theme} />
        </SafeAreaView>
      </SafeAreaProvider>
    </AppearanceContext.Provider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, height: Platform.OS === 'web' ? '100%' : undefined, minHeight: 0, backgroundColor: colors.background, overflow: 'hidden' },
  safeAreaLight: { backgroundColor: '#F3F5F8' },
  rtlRoot: { direction: 'rtl' },
  topBar: {
    height: 54,
    paddingHorizontal: contentPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBarLight: { backgroundColor: '#F3F5F8' },
  statusLeft: { width: 54 },
  statusRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  profileDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#303544', borderWidth: 1, borderColor: '#454B5C' },
  profileDotLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  timeText: { color: colors.text, fontWeight: '800', fontSize: 16 },
  percentText: { color: '#70A7FF', fontWeight: '800' },
  statusIcon: { marginLeft: 5 },
  topTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  topTitleLight: { color: '#1A2333' },
  bottomNav: {
    height: screenWidth < 390 ? 68 : 76,
    width: screenWidth < 760 ? screenWidth - (screenWidth < 390 ? 12 : 24) : 680,
    maxWidth: 680,
    alignSelf: 'center',
    marginBottom: 8,
    borderRadius: 24,
    backgroundColor: '#252932',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: '#343947',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 12,
  },
  bottomNavLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  bottomNavCompact: { height: 68, borderRadius: 22, paddingHorizontal: 1 },
  navItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 18, paddingVertical: 7 },
  navItemCompact: { gap: 2, borderRadius: 14, paddingVertical: 5 },
  navItemActive: { backgroundColor: 'rgba(255,212,77,0.10)' },
  navItemActiveLight: { backgroundColor: '#FFF4CC' },
  navLabel: { color: '#BFC3D0', fontWeight: '800', fontSize: compactLayout ? 10 : 11 },
  navLabelCompact: { fontSize: 9.5, maxWidth: '100%' },
  navLabelLight: { color: '#66756F' },
  navLabelActive: { color: colors.gold },
  screenContent: { paddingHorizontal: contentPadding, paddingBottom: 24, maxWidth: 720, width: '100%', alignSelf: 'center' },
  lightScreen: { backgroundColor: '#F3F5F8' },
  lightText: { color: '#1A2333' },
  lightMutedText: { color: '#66756F' },
  lightGoldText: { color: '#8A6515' },
  kicker: { color: '#C0C3D0', fontSize: compactLayout ? 14 : 16, fontWeight: '800', marginTop: 8 },
  heroGreeting: { color: colors.text, fontSize: compactLayout ? 32 : 38, fontWeight: '900', marginTop: 8, marginBottom: 18 },
  homePrayerCard: { backgroundColor: '#2F2A20', borderWidth: 1, borderColor: '#5A4A31', borderRadius: 26, padding: compactLayout ? 16 : 20, marginBottom: 16 },
  homePrayerCardLight: { backgroundColor: '#FFF9EC', borderColor: '#E3C989' },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#3B372D', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 5 },
  liveBadgeLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#55D6A8' },
  liveText: { color: '#D4D6DE', fontSize: 12, fontWeight: '800' },
  liveTextLight: { color: '#4F5968' },
  nextPrayerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  nextPrayerName: { color: colors.text, fontSize: compactLayout ? 27 : 32, fontWeight: '900', marginTop: 5 },
  nextPrayerTime: { color: colors.gold, fontSize: compactLayout ? 34 : 42, fontWeight: '900', marginTop: 2 },
  prayerDial: { width: compactLayout ? 92 : 112, height: compactLayout ? 92 : 112, borderRadius: 56, borderWidth: 10, borderColor: '#45402F', borderRightColor: colors.gold, borderTopColor: colors.gold, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }] },
  prayerDialInner: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: '#242A35', transform: [{ rotate: '12deg' }] },
  homePrayerDivider: { height: 1, backgroundColor: '#514734', marginVertical: 14 },
  homePrayerSchedule: { flexDirection: 'row', justifyContent: 'space-between', gap: compactLayout ? 3 : 6 },
  homePrayerItem: { flex: 1, minWidth: 0, height: 76, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#242A35', paddingHorizontal: 2 },
  homePrayerItemLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  homePrayerItemActive: { backgroundColor: '#4A3C25', borderWidth: 1, borderColor: '#76613C' },
  homePrayerName: { color: '#C5C8D4', fontSize: compactLayout ? 10 : 12, fontWeight: '800', marginTop: 3 },
  homePrayerNameActive: { color: colors.gold },
  homePrayerTime: { color: colors.text, fontSize: compactLayout ? 11 : 13, fontWeight: '900', marginTop: 3 },
  homePrayerTimeActive: { color: colors.gold },
  ramadanCard: { backgroundColor: '#322A20', borderWidth: 1, borderColor: '#5A4A31', borderRadius: 30, padding: 22, marginBottom: 18 },
  ramadanCardLight: { backgroundColor: '#FFF9EC', borderColor: '#E3C989' },
  cardTopLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kickerGold: { color: colors.gold, fontWeight: '900', letterSpacing: 1.2, fontSize: 16 },
  cardTitle: { color: colors.text, fontSize: 34, fontWeight: '900', marginTop: 12 },
  cardDate: { color: '#BDB5A8', fontSize: 17, marginTop: 8 },
  countdown: { color: colors.gold, fontSize: 42, fontWeight: '900', marginTop: 16 },
  eventRow: { minHeight: 82, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 18, paddingHorizontal: 16, marginBottom: 12 },
  eventRowLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  eventLine: { width: 4, height: 44, borderRadius: 2, backgroundColor: '#A88A38', marginRight: 14 },
  eventTitle: { color: colors.text, fontSize: 17, fontWeight: '800', maxWidth: 220 },
  eventDate: { color: '#AAAEC0', marginTop: 5, fontSize: 14 },
  eventDistance: { marginLeft: 'auto', color: colors.text, fontWeight: '800', fontSize: 14 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: '#222837', paddingTop: 14, marginBottom: 16 },
  noticeText: { color: '#A8AABD', fontSize: 12 },
  hadithCard: { backgroundColor: colors.surface, borderRadius: 24, padding: 20, marginBottom: 10 },
  hadithCardLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  quoteMarks: { color: '#A88A38', fontSize: 38, fontWeight: '900' },
  hadithText: { color: colors.text, fontSize: 20, lineHeight: 30, fontWeight: '700', marginTop: 8 },
  hadithSource: { color: '#BBBFD0', fontSize: 15, marginTop: 12, fontWeight: '800' },
  pageTitleHidden: { display: 'none' },
  prayerHero: { backgroundColor: '#30291E', borderRadius: 26, borderWidth: 1, borderColor: '#59482C', padding: 22, marginTop: 8 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  locationText: { color: '#BFB7A7', fontSize: 17, fontWeight: '800' },
  prayerTime: { color: colors.text, fontSize: 25, fontWeight: '800', marginTop: 4 },
  timeRemainingLabel: { color: '#AAAFC0', fontSize: 16, marginTop: 16 },
  remainingTime: { color: colors.gold, fontSize: 52, fontWeight: '900', marginTop: 2 },
  prayerProgress: { marginTop: 10 },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: '#242A33', overflow: 'hidden' },
  progressFill: { width: '77%', height: 7, backgroundColor: colors.gold, borderRadius: 4 },
  prayerArc: { height: 120, marginTop: 6, marginHorizontal: 16 },
  arcLine: { position: 'absolute', width: '100%', height: 90, borderTopWidth: 3, borderTopColor: '#A88A38', borderRadius: 100, transform: [{ rotate: '-8deg' }], top: 18 },
  arcDot: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: colors.gold, left: '48%', top: 14 },
  arcLabels: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between' },
  arcLabelMuted: { color: '#A7AABD', fontWeight: '800', fontSize: 16 },
  arcValue: { color: colors.gold, fontWeight: '900', fontSize: 21, marginTop: 3 },
  prayerList: { marginTop: 4, gap: 8 },
  prayerRow: { height: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, backgroundColor: colors.surface, borderRadius: 20 },
  prayerRowActive: { backgroundColor: '#332A1D', borderWidth: 1, borderColor: '#5A4A31' },
  prayerNameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  prayerName: { color: colors.text, fontWeight: '800', fontSize: 22 },
  prayerNameActive: { color: colors.gold },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  prayerTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  prayerListTime: { color: colors.text, fontWeight: '900', fontSize: 21 },
  radioEmpty: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#7D8293' },
  scanScreen: { flex: 1 },
  cameraContainer: { height: compactLayout ? 330 : 390, marginHorizontal: contentPadding, marginTop: 8, borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', position: 'relative' },
  camera: { flex: 1 },
  scanFrame: { position: 'absolute', left: '50%', top: compactLayout ? 90 : 110, width: compactLayout ? 210 : 240, height: 150, marginLeft: compactLayout ? -105 : -120, borderWidth: 3, borderColor: colors.text, borderRadius: 20 },
  permissionCard: { height: compactLayout ? 330 : 390, marginHorizontal: contentPadding, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', gap: 16 },
  permissionCardLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  permissionTitle: { color: colors.text, fontSize: 20, fontWeight: '800' },
  manualCard: { marginHorizontal: contentPadding, marginTop: 14 },
  manualLabel: { color: colors.text, fontWeight: '800', marginBottom: 8 },
  manualRow: { flexDirection: 'row', gap: 8 },
  manualInput: { flex: 1, height: 52, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, color: colors.text, paddingHorizontal: 14 },
  manualInputLight: { backgroundColor: '#FFFFFF', borderColor: '#CCD5DF', color: '#1A2333' },
  lookupButton: { width: 52, height: 52, borderRadius: 14, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  ingredientLink: { color: colors.gold, textAlign: 'center', marginTop: 12, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, marginTop: 10 },
  cardLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  sectionTitle: { color: colors.text, fontSize: 21, fontWeight: '900' },
  ingredientInput: { minHeight: 150, backgroundColor: '#0E121E', borderRadius: 16, borderWidth: 1, borderColor: colors.line, color: colors.text, padding: 14, textAlignVertical: 'top', marginTop: 12 },
  assessmentCard: { backgroundColor: '#30291E', borderRadius: 16, padding: 14, marginTop: 12 },
  assessmentTitle: { fontSize: 20, fontWeight: '900' },
  reasonText: { color: '#CDD0DC', lineHeight: 21, marginTop: 6 },
  secondaryButton: { marginTop: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.gold, paddingVertical: 13 },
  secondaryButtonText: { color: colors.gold, textAlign: 'center', fontWeight: '800' },
  loadingCard: { height: 220, backgroundColor: colors.surface, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: colors.muted, marginTop: 12 },
  statusPill: { alignSelf: 'flex-start', borderWidth: 2, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  statusPillText: { fontWeight: '900' },
  productName: { color: colors.text, fontSize: 24, fontWeight: '900', marginTop: 14 },
  brandText: { color: colors.muted, marginTop: 4 },
  detailLabel: { color: colors.muted, fontWeight: '900', marginTop: 18, fontSize: 12 },
  detailValue: { color: colors.text, lineHeight: 22, marginTop: 6 },
  sourceText: { color: '#777C8E', fontSize: 12, marginTop: 14 },
  missingSubmissionCard: { backgroundColor: '#30291E', borderRadius: 18, borderWidth: 1, borderColor: '#5A4A31', padding: 16, marginTop: 16 },
  missingSubmissionCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  missingSubmissionTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  missingSubmissionActions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  readOnlyInput: { color: '#AEB2C1', opacity: 0.8 },
  submissionSuccessInline: { minHeight: 58, borderRadius: 16, backgroundColor: '#23483D', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, marginTop: 16 },
  submissionSuccessText: { color: '#72E3C1', fontWeight: '900', flex: 1 },
  productActionsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  productAction: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1, borderColor: '#5A4A31', backgroundColor: '#30291E', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  productActionActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  productActionText: { color: colors.gold, fontWeight: '900' },
  productActionTextActive: { color: colors.background },
  primaryButton: { backgroundColor: colors.gold, borderRadius: 14, paddingVertical: 14, marginTop: 16, alignItems: 'center' },
  primaryButtonText: { color: colors.background, fontWeight: '900', textAlign: 'center' },
  pageTitle: { color: colors.text, fontSize: 38, fontWeight: '900', marginTop: 8, marginBottom: 22 },
  compareInfo: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, marginBottom: 20, flexDirection: 'row', alignItems: 'center' },
  compareInfoLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  compareSelectionScreen: { flex: 1 },
  compareSelectionContent: { paddingBottom: 116 },
  compareInfoText: { flex: 1, minWidth: 0 },
  compareCountWrap: { width: 76, alignItems: 'center', marginLeft: 8 },
  compareHint: { color: '#B1B4C3', fontSize: 15, lineHeight: 21, maxWidth: 250, marginTop: 6 },
  compareCount: { color: colors.text, fontSize: 34, fontWeight: '900', marginLeft: 'auto' },
  compareCountLabel: { color: '#B1B4C3', fontSize: 15, marginLeft: 4, marginTop: 13 },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  productTile: { width: screenWidth < 560 ? '100%' : '48%', minHeight: 270, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' },
  productTileLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA', shadowColor: '#8797A8', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  productTileActive: { borderWidth: 2, borderColor: colors.gold, backgroundColor: '#232839' },
  productTileActiveLight: { borderWidth: 2, borderColor: '#315F91', backgroundColor: '#F7FAFD' },
  productImagePlaceholder: { height: compactLayout ? 150 : 145, margin: 8, borderRadius: 16, backgroundColor: '#D4D6D6', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  productImagePlaceholderLight: { backgroundColor: '#EEF2F6', borderWidth: 1, borderColor: '#DDE3EA' },
  tileStatus: { position: 'absolute', top: 9, left: 9, maxWidth: '72%', backgroundColor: '#1D2230', borderWidth: 0 },
  tileCheck: { position: 'absolute', right: 12, top: 12, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  tileCheckLight: { backgroundColor: '#315F91' },
  productTileBody: { flex: 1, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 12 },
  productTileName: { color: colors.text, fontSize: 17, lineHeight: 22, fontWeight: '900', minHeight: 44 },
  productTileBrand: { color: '#AEB2C1', fontSize: 14, marginTop: 3 },
  productTileMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 },
  productBarcodeIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#242938', alignItems: 'center', justifyContent: 'center' },
  productBarcodeIconLight: { backgroundColor: '#EDF1F5' },
  productTileBarcode: { color: colors.muted, flex: 1, fontSize: 12, fontVariant: ['tabular-nums'] as never },
  productSelectedStripe: { height: 34, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: '#65502E' },
  productSelectedStripeLight: { backgroundColor: '#EEF5FC', borderTopColor: '#C8D9EA' },
  productSelectedText: { color: colors.gold, fontSize: 12, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.8 },
  productSelectedTextLight: { color: '#315F91' },
  compareSelectedButton: {
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 18,
  },
  compareSelectedButtonText: { color: colors.background, fontSize: 16, fontWeight: '900' },
  fixedCompareActions: {
    position: 'absolute',
    left: contentPadding,
    right: contentPadding,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clearSelectionCompact: {
    height: 54,
    minWidth: 92,
    borderRadius: 27,
    backgroundColor: '#282E3D',
    borderWidth: 1,
    borderColor: '#40475A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  clearSelectionCompactText: { color: '#FF7A86', fontSize: 15, fontWeight: '900' },
  compareSelectedButtonFixed: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  compareSelectedButtonDisabled: { backgroundColor: '#343947', borderWidth: 1, borderColor: '#454B5C' },
  compareSelectedButtonTextFixed: { color: colors.background, fontSize: 16, fontWeight: '900' },
  compareSelectedButtonTextDisabled: { color: '#777D8C' },
  compareScroll: { paddingHorizontal: contentPadding, paddingBottom: 30, maxWidth: 720, width: '100%', alignSelf: 'center' },
  compareHeader: { height: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  comparePageTitle: { color: colors.text, fontSize: compactLayout ? 25 : 30, fontWeight: '900' },
  doneButton: { minWidth: 78, height: 48, borderRadius: 24, backgroundColor: '#282E3D', borderWidth: 1, borderColor: '#343A49', alignItems: 'center', justifyContent: 'center' },
  doneButtonText: { color: colors.gold, fontSize: 16, fontWeight: '900' },
  comparedProductRow: { minHeight: 118, backgroundColor: colors.surface, borderRadius: 24, flexDirection: 'row', alignItems: 'center', padding: 14, marginBottom: 0 },
  comparedProductRowLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  comparedNumber: { position: 'absolute', left: 18, top: 18, zIndex: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: '#090D18', color: colors.text, textAlign: 'center', textAlignVertical: 'center', fontWeight: '900', overflow: 'hidden' },
  comparedImage: { width: 92, height: 92, borderRadius: 18, backgroundColor: '#D4D6D6', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  comparedName: { color: colors.text, fontSize: 20, fontWeight: '900', flexShrink: 1 },
  comparedBrand: { color: '#AEB2C1', fontSize: 16, marginTop: 5 },
  comparedStatus: { fontSize: 16, fontWeight: '900', marginTop: 8 },
  vsBadge: { width: 70, height: 70, borderRadius: 35, backgroundColor: '#090D18', alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginVertical: -1, zIndex: 2 },
  vsText: { color: colors.gold, fontSize: 24, fontWeight: '900' },
  nutritionSection: { marginTop: 16 },
  nutritionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  nutritionTitle: { color: colors.text, fontSize: compactLayout ? 21 : 25, fontWeight: '900', flexShrink: 1 },
  nutritionRow: { marginBottom: 18 },
  nutritionProductLabels: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  nutritionProductName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  miniNumber: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#090D18', color: colors.text, textAlign: 'center', textAlignVertical: 'center', fontSize: 11, fontWeight: '900', overflow: 'hidden' },
  nutritionNameText: { color: colors.text, fontWeight: '800', flex: 1, fontSize: 12 },
  nutritionLabel: { color: '#AEB2C1', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  nutritionValues: { flexDirection: 'row', gap: 12 },
  nutritionValueCard: { flex: 1, minHeight: 82, backgroundColor: '#171B28', borderRadius: 17, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  nutritionValueCardLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  nutritionValueCardAlt: { backgroundColor: '#3A2E20', borderWidth: 1, borderColor: '#62502F' },
  nutritionValueCardAltLight: { backgroundColor: '#FFF9EC', borderWidth: 1, borderColor: '#E3C989' },
  nutritionValue: { color: '#F7F8FC', fontSize: compactLayout ? 18 : 22, fontWeight: '900' },
  nutritionValueAlt: { color: colors.gold },
  nutritionUnit: { fontSize: 13, color: '#C1C4D0' },
  nutritionBarTrack: { width: '75%', height: 5, borderRadius: 3, backgroundColor: '#343847', marginTop: 10, overflow: 'hidden' },
  nutritionBarFill: { height: 5, borderRadius: 3, backgroundColor: '#D7DAE3' },
  nutritionBarFillAlt: { backgroundColor: colors.gold },
  detailsScreen: { flex: 1 },
  detailsHeader: { height: 72, flexDirection: 'row', alignItems: 'center', paddingHorizontal: contentPadding },
  backButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  detailsTitle: { color: colors.text, flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '900' },
  detailsContent: { paddingHorizontal: contentPadding, paddingBottom: 32, maxWidth: 720, width: '100%', alignSelf: 'center' },
  detailProductTitleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18, gap: 12 },
  detailNumber: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#090D18', color: colors.text, textAlign: 'center', textAlignVertical: 'center', fontWeight: '900', overflow: 'hidden' },
  detailProductTitle: { color: colors.text, fontSize: 24, fontWeight: '900', flex: 1 },
  detailAlcohol: { color: '#AEB2C1', fontSize: 20, marginTop: 18 },
  detailSectionTitle: { color: colors.text, fontSize: 28, fontWeight: '900', marginTop: 26, marginBottom: 12 },
  detailInsightGold: { minHeight: 72, borderRadius: 24, backgroundColor: '#362C20', borderWidth: 1, borderColor: '#5A4A31', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, marginBottom: 10 },
  detailInsightGoldLight: { backgroundColor: '#FFFFFF', borderColor: '#E3C989' },
  detailInsightRed: { minHeight: 72, borderRadius: 24, backgroundColor: '#3A1E24', borderWidth: 1, borderColor: '#6A2832', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, marginBottom: 10 },
  detailInsightRedLight: { backgroundColor: '#FFF5F6', borderColor: '#F0C8CD' },
  detailEmoji: { fontSize: 20 },
  detailInsightText: { color: colors.text, fontSize: compactLayout ? 16 : 18, lineHeight: 24, flex: 1, fontWeight: '600' },
  kcalIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#B34B57', alignItems: 'center', justifyContent: 'center' },
  kcalText: { color: '#FFF', fontSize: 8, fontWeight: '900' },
  clearSelectionButton: { height: 64, borderRadius: 32, backgroundColor: '#282E3D', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 20 },
  clearSelectionText: { color: '#FF7A86', fontSize: 18, fontWeight: '900' },
  emptyWatchlist: { alignItems: 'center', marginTop: 46 },
  emptyIcon: { width: 135, height: 135, borderRadius: 68, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.text, fontSize: 34, fontWeight: '900', marginTop: 24, textAlign: 'center' },
  emptyText: { color: '#AEB2C1', fontSize: 20, lineHeight: 30, textAlign: 'center', marginTop: 14 },
  watchlistFeatures: { backgroundColor: colors.surface, borderRadius: 24, padding: 14, marginTop: 40 },
  watchlistFeaturesLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 14, height: 64 },
  featureIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center' },
  featureText: { color: colors.text, fontSize: 17, fontWeight: '800', flex: 1 },
  watchlistHint: { color: '#AEB2C1', fontSize: 15, textAlign: 'center', lineHeight: 24, marginTop: 20 },
  watchlistItems: { gap: 10, marginTop: -8 },
  watchlistItem: { minHeight: 96, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12 },
  watchlistItemLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  watchlistItemIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center' },
  watchlistItemName: { color: colors.text, fontSize: 17, fontWeight: '900' },
  watchlistItemBrand: { color: colors.muted, marginTop: 4, fontSize: 12 },
  watchlistItemStatus: { marginTop: 6, fontWeight: '900' },
  historySection: { marginTop: 24 },
  historyHeader: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 4 },
  historyTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  historyClearButton: { height: 38, borderRadius: 19, paddingHorizontal: 12, borderWidth: 1, borderColor: '#71313B', backgroundColor: '#47222A', flexDirection: 'row', alignItems: 'center', gap: 6 },
  historyClearText: { color: '#FF8A96', fontSize: 12, fontWeight: '900' },
  historyRow: { minHeight: 68, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, marginBottom: 8 },
  historyRowLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  historyName: { color: colors.text, fontWeight: '800' },
  historyMeta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  historyStatus: { fontSize: 20, fontWeight: '900' },
  webFormContent: { maxWidth: 860, paddingTop: 12 },
  webIntro: { color: '#AEB2C1', fontSize: 16, lineHeight: 24, marginTop: -12, marginBottom: 18 },
  submissionSuccess: { backgroundColor: colors.surface, borderRadius: 24, alignItems: 'center', padding: 28 },
  webFormCard: { backgroundColor: colors.surface, borderRadius: 24, padding: Platform.OS === 'web' ? 24 : 18, borderWidth: 1, borderColor: colors.line },
  webFormCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  formLabelLight: { color: '#4F5D6C' },
  webFormGrid: { flexDirection: Platform.OS === 'web' ? 'row' : 'column', flexWrap: 'wrap', gap: 14 },
  webFormField: { flexGrow: 1, flexBasis: Platform.OS === 'web' ? '48%' : '100%', marginBottom: 4 },
  formLabel: { color: '#C6CAD7', fontSize: 14, fontWeight: '800', marginBottom: 7, marginTop: 8 },
  webInput: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: '#0E121E', color: colors.text, paddingHorizontal: 14, paddingVertical: 12 },
  webTextarea: { minHeight: 130, textAlignVertical: 'top' },
  submitProductButton: { minHeight: 52, borderRadius: 26, backgroundColor: colors.gold, marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  submitProductButtonText: { color: colors.background, fontSize: 16, fontWeight: '900' },
  adminLoginScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: contentPadding },
  adminLoginCard: { width: '100%', maxWidth: 430, backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: 24, alignItems: 'center' },
  adminLoginCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminLogo: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  adminLoginTitle: { color: colors.text, fontSize: 25, fontWeight: '900', textAlign: 'center' },
  adminLoginSubtitle: { color: colors.muted, textAlign: 'center', lineHeight: 22, marginTop: 8, marginBottom: 18 },
  demoCredential: { color: '#777C8E', fontSize: 12, marginTop: 12 },
  adminContent: { maxWidth: 860 },
  adminHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  adminLogout: { height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 7 },
  adminLogoutText: { color: colors.text, fontWeight: '800' },
  adminStats: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  adminStatCard: { flex: 1, minWidth: 0, backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.line, alignItems: 'center', paddingVertical: 16 },
  adminStatCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminStatNumber: { color: colors.gold, fontSize: 28, fontWeight: '900' },
  adminStatLabel: { color: colors.muted, marginTop: 3 },
  adminSection: { backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: 18, marginTop: 12 },
  adminSectionLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminSectionTitle: { color: colors.text, fontSize: 21, fontWeight: '900', marginBottom: 12 },
  adminToggleRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  adminToggleTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  adminToggleSubtitle: { color: colors.muted, marginTop: 4 },
  toggle: { width: 52, height: 30, borderRadius: 15, backgroundColor: '#40465A', justifyContent: 'center', padding: 3 },
  toggleActive: { backgroundColor: colors.gold },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#D7DAE3' },
  toggleKnobActive: { alignSelf: 'flex-end', backgroundColor: colors.background },
  adminProductForm: { gap: 8 },
  adminInput: { marginBottom: 4 },
  statusButtons: { flexDirection: 'row', gap: 8 },
  statusButton: { flex: 1, height: 42, borderRadius: 21, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  statusButtonActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  statusButtonText: { color: colors.muted, fontWeight: '800', textTransform: 'capitalize' },
  statusButtonTextActive: { color: colors.background },
  adminEmpty: { color: colors.muted, paddingVertical: 12 },
  submissionRow: { minHeight: 82, borderRadius: 16, backgroundColor: '#101522', borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  submissionRowLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  submissionName: { color: colors.text, fontSize: 16, fontWeight: '900' },
  submissionMeta: { color: colors.muted, marginTop: 4 },
  submissionStatus: { color: colors.gold, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginTop: 5 },
  submissionActions: { flexDirection: 'row', gap: 6 },
  approveButton: { height: 38, borderRadius: 19, backgroundColor: '#23483D', paddingHorizontal: 12, justifyContent: 'center' },
  approveButtonText: { color: '#72E3C1', fontWeight: '900' },
  rejectButton: { height: 38, borderRadius: 19, backgroundColor: '#47222A', paddingHorizontal: 12, justifyContent: 'center' },
  rejectButtonText: { color: '#FF8A96', fontWeight: '900' },
  adminDashboard: { flex: 1, height: Platform.OS === 'web' ? '100%' : undefined, minHeight: 0, flexDirection: screenWidth < 760 ? 'column' : 'row', backgroundColor: '#090D18', overflow: 'hidden' },
  adminDashboardLight: { backgroundColor: '#F3F5F8' },
  adminSidebar: {
    width: screenWidth < 760 ? '100%' : 230,
    minHeight: screenWidth < 760 ? 82 : '100%',
    backgroundColor: '#111625',
    borderRightWidth: screenWidth < 760 ? 0 : 1,
    borderBottomWidth: screenWidth < 760 ? 1 : 0,
    borderColor: '#252B3A',
    paddingHorizontal: screenWidth < 760 ? 10 : 16,
    paddingVertical: screenWidth < 760 ? 8 : 18,
  },
  adminSidebarLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    display: screenWidth < 760 ? 'none' : 'flex',
  },
  adminBrandIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  adminBrandTitle: { color: colors.text, fontSize: 15, fontWeight: '900' },
  adminBrandSubtitle: { color: '#8D94A3', fontSize: 11, marginTop: 2 },
  adminNavList: {
    flexDirection: screenWidth < 760 ? 'row' : 'column',
    flexWrap: screenWidth < 760 ? 'nowrap' : 'nowrap',
    gap: screenWidth < 760 ? 4 : 6,
    marginTop: screenWidth < 760 ? 0 : 24,
  },
  adminNavItem: {
    height: screenWidth < 760 ? 58 : 44,
    flex: screenWidth < 760 ? 1 : undefined,
    borderRadius: 12,
    flexDirection: screenWidth < 760 ? 'column' : 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: screenWidth < 760 ? 2 : 10,
    paddingHorizontal: screenWidth < 760 ? 2 : 12,
  },
  adminNavItemActive: { backgroundColor: '#30291E' },
  adminNavItemActiveLight: { backgroundColor: '#FFF4CC' },
  adminNavText: { color: '#AEB2C1', fontSize: screenWidth < 760 ? 9 : 13, fontWeight: '800', textAlign: 'center' },
  adminNavTextActive: { color: colors.gold },
  adminSignOut: {
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    marginTop: 'auto',
    display: screenWidth < 760 ? 'none' : 'flex',
  },
  adminSignOutText: { color: '#FF7A86', fontSize: 13, fontWeight: '800' },
  adminMain: { flex: 1, height: Platform.OS === 'web' ? '100%' : undefined, minHeight: 0 },
  adminMainContent: { paddingHorizontal: screenWidth < 760 ? 12 : 24, paddingVertical: 18, maxWidth: 1240, width: '100%', alignSelf: 'center' },
  adminTopbar: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  adminPageTitle: { color: colors.text, fontSize: screenWidth < 760 ? 24 : 32, fontWeight: '900' },
  adminPageSubtitle: { color: colors.muted, fontSize: 13, marginTop: 4 },
  adminTopActions: { flexDirection: 'row', alignItems: 'center' },
  adminHealth: { height: 38, borderRadius: 19, backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  adminHealthLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminHealthDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#55D6A8' },
  adminHealthText: { color: '#C6CAD7', fontSize: 11, fontWeight: '800' },
  adminStatsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  adminMetricCard: { flexGrow: 1, flexBasis: screenWidth < 760 ? '48%' : 180, minHeight: 130, borderRadius: 18, backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49', padding: 16 },
  adminMetricCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminMetricIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center' },
  adminMetricValue: { color: colors.text, fontSize: 28, fontWeight: '900', marginTop: 10 },
  adminMetricLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
  adminOverviewGrid: { flexDirection: screenWidth < 760 ? 'column' : 'row', gap: 12, marginTop: 12 },
  adminPanel: { flex: 1, minHeight: 160, borderRadius: 18, backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49', padding: 16 },
  adminPanelLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminPanelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  adminPanelTitle: { color: colors.text, fontSize: 17, fontWeight: '900' },
  adminPanelLink: { color: colors.gold, fontSize: 12, fontWeight: '900' },
  adminActivityRow: { minHeight: 58, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 4 },
  adminActivityRowLight: { borderBottomWidth: 1, borderBottomColor: '#EDF1F5' },
  adminSubmissionIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center' },
  adminActivityDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#55D6A8', marginHorizontal: 15 },
  adminActivityTitle: { color: colors.text, fontSize: 13, fontWeight: '800' },
  adminActivityMeta: { color: colors.muted, fontSize: 11, marginTop: 3 },
  adminDetailLayout: { flexDirection: screenWidth < 760 ? 'column' : 'row', gap: 12 },
  adminSubmissionQueue: { flex: screenWidth < 760 ? undefined : 0.42 },
  adminSubmissionDetail: { flex: screenWidth < 760 ? undefined : 0.58, minHeight: 360 },
  adminFilterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  adminFilterButton: { height: 34, borderRadius: 17, borderWidth: 1, borderColor: '#343A49', paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  adminFilterButtonActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  adminFilterText: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'capitalize' },
  adminFilterTextActive: { color: colors.background },
  adminQueueRow: { minHeight: 64, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, marginBottom: 6 },
  adminQueueRowLight: { borderBottomWidth: 1, borderBottomColor: '#EDF1F5' },
  adminQueueRowActive: { backgroundColor: '#30291E' },
  adminStatusBadge: { borderRadius: 10, backgroundColor: '#30291E', color: colors.gold, fontSize: 10, fontWeight: '900', paddingHorizontal: 7, paddingVertical: 5, textTransform: 'capitalize', overflow: 'hidden' },
  adminStatusApproved: { backgroundColor: '#23483D', color: '#72E3C1' },
  adminStatusRejected: { backgroundColor: '#47222A', color: '#FF8A96' },
  adminDetailBarcode: { color: colors.muted, fontSize: 13, marginTop: 8 },
  adminDetailText: { color: colors.muted, fontSize: 13, marginTop: 6 },
  adminDetailLabel: { color: colors.text, fontSize: 13, fontWeight: '900', marginTop: 18 },
  adminDetailIngredients: { color: colors.text, lineHeight: 22, backgroundColor: '#0E121E', borderRadius: 12, padding: 12, marginTop: 8 },
  adminDecisionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  adminEmptyDetail: { minHeight: 280, alignItems: 'center', justifyContent: 'center', gap: 10 },
  adminProductFormGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  adminTableHeader: { flexDirection: screenWidth < 760 ? 'column' : 'row', alignItems: screenWidth < 760 ? 'stretch' : 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 },
  adminSearch: { height: 42, width: screenWidth < 760 ? '100%' : 280, borderRadius: 21, backgroundColor: '#0E121E', borderWidth: 1, borderColor: '#343A49', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  adminSearchLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminSearchInput: { flex: 1, height: 40, color: colors.text, outlineStyle: 'none' as never },
  adminProductRow: { minHeight: 66, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: '#252A38', paddingVertical: 8 },
  adminProductRowLight: { borderBottomColor: '#EDF1F5' },
  adminTableButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#242938', alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  adminUpdateButton: { height: 42, borderRadius: 21, backgroundColor: colors.gold, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  adminUpdateButtonText: { color: colors.background, fontSize: 12, fontWeight: '900' },
  adminDatabaseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  adminDatabaseCard: { flexGrow: 1, flexBasis: 180, minHeight: 110, borderRadius: 16, backgroundColor: '#0E121E', borderWidth: 1, borderColor: '#343A49', justifyContent: 'center', padding: 16 },
  adminDatabaseCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  adminDatabaseValue: { color: colors.gold, fontSize: 34, fontWeight: '900' },
  adminDatabaseValueSmall: { color: colors.text, fontSize: 16, fontWeight: '900' },
  adminDatabaseLabel: { color: colors.muted, fontSize: 12, marginTop: 4 },
  adminDatabaseNotice: { minHeight: 58, borderRadius: 12, backgroundColor: '#30291E', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, marginTop: 12 },
  adminDatabaseNoticeText: { color: '#C6CAD7', fontSize: 12, lineHeight: 18, flex: 1 },
  settingsContent: { paddingHorizontal: contentPadding, paddingTop: 8, paddingBottom: 30, maxWidth: 720, width: '100%', alignSelf: 'center' },
  settingsContentLight: { backgroundColor: '#F3F5F8' },
  settingsTitle: { color: colors.text, fontSize: 38, fontWeight: '900', textAlign: 'center', marginBottom: 20 },
  settingsTitleLight: { color: '#1A2333' },
  profileCard: { minHeight: 150, borderRadius: 24, backgroundColor: colors.surface, padding: compactLayout ? 14 : 18, flexDirection: 'row', alignItems: 'center', gap: compactLayout ? 12 : 16 },
  profileCardLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  profileAvatar: { width: compactLayout ? 82 : 110, height: compactLayout ? 82 : 110, borderRadius: compactLayout ? 41 : 55, borderWidth: 3, borderColor: colors.gold, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center' },
  profileStatus: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#23483D', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end', marginBottom: 8 },
  profileStatusLight: { backgroundColor: '#E8F6F1', borderWidth: 1, borderColor: '#C4E5DA' },
  profileName: { color: colors.text, fontSize: 20, fontWeight: '900' },
  profileNameLight: { color: '#1A2333' },
  profileRole: { color: '#AEB2C1', fontSize: 16, marginTop: 6 },
  profileRoleLight: { color: '#66756F' },
  freeBadge: { flexDirection: 'row', alignItems: 'center', marginTop: 10, backgroundColor: '#30291E', alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4 },
  freeBadgeLight: { backgroundColor: '#FFF4E6' },
  freeBadgeText: { color: colors.orange, fontWeight: '900' },
  supportCard: { backgroundColor: '#33281B', borderWidth: 1, borderColor: '#65502E', borderRadius: 24, padding: 18, marginTop: 16 },
  supportCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  supportHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  supportIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#5C4025', alignItems: 'center', justifyContent: 'center' },
  supportIconLight: { backgroundColor: '#FFF0EB', borderWidth: 1, borderColor: '#F3C3B4' },
  supportTitle: { color: colors.text, fontSize: 20, fontWeight: '900' },
  supportSubtitle: { color: '#B8B1A6', fontSize: 14, marginTop: 3 },
  donationText: { color: '#B8B1A6', lineHeight: 21, marginTop: 12 },
  donateButton: { height: 52, borderRadius: 26, backgroundColor: colors.gold, marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  donateButtonText: { color: colors.background, fontSize: 17, fontWeight: '900' },
  settingsSection: { color: '#AEB2C1', fontSize: 14, fontWeight: '900', letterSpacing: 1.5, marginTop: 28, marginBottom: 10 },
  settingsGroup: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  settingsRow: { minHeight: 74, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#252A38' },
  settingsRowLight: { backgroundColor: '#FFFFFF', borderBottomColor: '#EDF1F5' },
  settingIcon: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, backgroundColor: '#242938', alignItems: 'center', justifyContent: 'center' },
  settingIconLight: { backgroundColor: '#EDF1F5' },
  settingTextWrap: { flex: 1, marginHorizontal: 14 },
  settingTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  settingSubtitle: { color: '#AEB2C1', fontSize: 14, marginTop: 4 },
  settingTitleLight: { color: '#1A2333' },
  settingSubtitleLight: { color: '#66756F' },
  themeOption: { minHeight: 96, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, marginBottom: 10 },
  themeOptionLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  themeOptionActive: { borderColor: colors.gold, backgroundColor: '#30291E' },
  themeOptionActiveLight: { borderColor: '#4A78A8', borderWidth: 2, backgroundColor: '#EEF5FC' },
  themePreview: { width: 76, height: 58, borderRadius: 10, padding: 8 },
  themePreviewDark: { backgroundColor: '#090D18', borderWidth: 1, borderColor: '#343A49' },
  themePreviewLight: { backgroundColor: '#F3F5F8', borderWidth: 1, borderColor: '#DDE3EA' },
  themePreviewIcon: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  themePreviewIconDark: { backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49' },
  themePreviewIconLight: { backgroundColor: '#FFF9EC', borderWidth: 1, borderColor: '#E3C989' },
  themePreviewCard: { flex: 1, borderRadius: 6, backgroundColor: '#171B28' },
  themePreviewCardLight: { backgroundColor: '#FFFFFF' },
  languageNative: { width: 88, color: colors.text, fontSize: 20, fontWeight: '900' },
  settingsSubHeader: { height: 58, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  settingsBack: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  settingsBackLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA' },
  settingsSubTitle: { color: colors.text, fontSize: 28, fontWeight: '900' },
  settingsSubDescription: { color: colors.muted, lineHeight: 22, marginBottom: 14 },
  shoppingAddRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  shoppingAddButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  shoppingRow: { minHeight: 58, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, marginBottom: 8 },
  shoppingRowLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  shoppingRowPurchased: { opacity: 0.6 },
  shoppingRowText: { color: colors.text, fontSize: 16, fontWeight: '800', flex: 1 },
  shoppingRowTextPurchased: { textDecorationLine: 'line-through' },
  allergenRow: { minHeight: 58, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 8 },
  allergenRowLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  allergenRowActive: { borderColor: '#76613C', backgroundColor: '#30291E' },
  allergenNameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  allergenIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#242938', alignItems: 'center', justifyContent: 'center' },
  allergenIconLight: { backgroundColor: '#F0F3F6' },
  allergenText: { color: colors.text, fontSize: 16, fontWeight: '800' },
  offlineCard: { backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.line, alignItems: 'center', padding: 24 },
  offlineCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  offlineNumber: { color: colors.gold, fontSize: 44, fontWeight: '900', marginTop: 8 },
  offlineTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  offlineDescription: { color: colors.muted, lineHeight: 22, textAlign: 'center', marginTop: 10 },
  privacyCard: { backgroundColor: colors.surface, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: 18 },
  privacyCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  dataSourceList: { gap: 8 },
  dataSourceCard: { minHeight: 82, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  dataSourceCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  dataSourceIcon: { width: 46, height: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  privacyIconTile: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#23483D', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 4 },
  privacyIconTileLight: { backgroundColor: '#E8F6F1', borderWidth: 1, borderColor: '#C4E5DA' },
  privacyHeading: { color: colors.text, fontSize: 18, fontWeight: '900', marginTop: 12 },
  privacyText: { color: colors.muted, lineHeight: 22, marginTop: 6 },
  settingsActionButton: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: '#343A49', backgroundColor: '#171B28', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, paddingHorizontal: 12 },
  settingsActionButtonLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  settingsActionText: { color: colors.gold, fontSize: 14, fontWeight: '900' },
  settingsActionTextLight: { color: '#315F91' },
  settingsActionDanger: { backgroundColor: '#47222A', borderColor: '#71313B' },
  settingsActionDangerText: { color: '#FF8A96' },
  websitePage: { flex: 1, backgroundColor: '#090D18' },
  webPageScroll: { flex: 1, height: Platform.OS === 'web' ? '100%' : undefined, minHeight: 0 },
  websitePageLight: { backgroundColor: '#F5F7FA' },
  websitePageContent: { minWidth: screenWidth < 380 ? 320 : undefined, width: '100%', alignItems: 'center' },
  websiteHeader: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    zIndex: 100,
    elevation: 20,
    minHeight: screenWidth < 760 ? 68 : 76,
    paddingHorizontal: screenWidth < 760 ? 16 : 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  websiteHeaderMobile: { minHeight: 68, paddingHorizontal: 12, position: 'relative', overflow: 'visible' },
  websiteHeaderLight: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#DDE3EA' },
  websiteBrand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  websiteBrandIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  websiteBrandText: { color: colors.text, fontSize: screenWidth < 760 ? 16 : 20, fontWeight: '900' },
  websiteBrandTextLight: { color: '#172033' },
  websiteNav: { flexDirection: 'row', alignItems: 'center', gap: screenWidth < 760 ? 8 : 24 },
  websiteNavMobileHidden: { display: 'none' },
  websiteNavItem: { paddingVertical: 10 },
  websiteNavText: { color: '#BFC3D0', fontSize: 14, fontWeight: '800' },
  websiteNavTextLight: { color: '#607080' },
  websiteNavTextActive: { color: colors.gold },
  websiteNavTextActiveLight: { color: '#8A6515' },
  websiteHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  websiteMobileMenu: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 64,
    zIndex: 200,
    borderRadius: 16,
    backgroundColor: '#171B28',
    borderWidth: 1,
    borderColor: '#343A49',
    padding: 8,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  websiteMobileMenuLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  websiteMobileMenuItem: { minHeight: 48, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  websiteMobileMenuItemActive: { backgroundColor: 'rgba(255,212,77,0.12)' },
  websiteMobileMenuText: { color: '#C6CAD7', fontSize: 14, fontWeight: '800' },
  websiteMobileMenuTextActive: { color: colors.gold },
  websiteIconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49', alignItems: 'center', justifyContent: 'center' },
  websiteIconButtonLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  websiteLanguageCode: { color: colors.text, fontSize: 11, fontWeight: '900' },
  websiteLanguageWrap: { position: 'relative', zIndex: 30 },
  websiteLanguageButton: { height: 40, minWidth: 68, borderRadius: 20, backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 10 },
  websiteLanguageButtonLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  websiteLanguageButtonActive: { borderColor: '#315F91' },
  websiteLanguageMenu: { position: 'absolute', right: 0, top: 46, width: 160, borderRadius: 14, backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49', padding: 6, shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 8 } },
  websiteLanguageMenuLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  websiteLanguageOption: { height: 38, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  websiteLanguageOptionActive: { backgroundColor: 'rgba(49,95,145,0.12)' },
  websiteLanguageOptionText: { color: '#C6CAD7', fontSize: 13, fontWeight: '800' },
  websiteLanguageOptionTextActive: { color: '#315F91' },
  websiteAdminLink: { height: 42, borderRadius: 21, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  websiteAdminLinkText: { color: '#C6CAD7', fontSize: 13, fontWeight: '800' },
  websiteAdminLinkTextLight: { color: '#607080' },
  websiteDownloadButton: { height: 42, borderRadius: 21, backgroundColor: colors.gold, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 7 },
  websiteDownloadButtonText: { color: colors.background, fontSize: 13, fontWeight: '900' },
  websiteHero: {
    width: '100%',
    maxWidth: 1180,
    minHeight: screenWidth < 760 ? 620 : 560,
    flexDirection: screenWidth < 760 ? 'column' : 'row',
    alignItems: 'center',
    paddingHorizontal: screenWidth < 760 ? 20 : 28,
    paddingTop: screenWidth < 760 ? 38 : 28,
    paddingBottom: 44,
  },
  websiteHeroText: { flex: screenWidth < 760 ? undefined : 1, width: screenWidth < 760 ? '100%' : undefined, maxWidth: 660 },
  websiteEyebrow: { height: 34, borderRadius: 17, backgroundColor: '#30291E', borderWidth: 1, borderColor: '#5A4A31', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8 },
  websiteEyebrowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
  websiteEyebrowText: { color: '#E3C989', fontSize: 12, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.6 },
  websiteHeroTitle: { color: colors.text, fontSize: screenWidth < 760 ? 44 : 72, lineHeight: screenWidth < 760 ? 50 : 78, fontWeight: '900', marginTop: 20, maxWidth: 620 },
  websiteHeroTitleLight: { color: '#172033' },
  websiteHeroSubtitle: { color: '#B8BCD0', fontSize: screenWidth < 760 ? 17 : 20, lineHeight: screenWidth < 760 ? 26 : 30, marginTop: 18, maxWidth: 560 },
  websiteHeroSubtitleLight: { color: '#5C6878' },
  websiteHeroActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 26 },
  websitePrimaryCTA: { minWidth: 170, height: 58, borderRadius: 16, backgroundColor: colors.gold, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 14 },
  websiteSecondaryCTA: { minWidth: 170, height: 58, borderRadius: 16, backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 14 },
  storeButtonSmall: { color: '#3B3423', fontSize: 9, fontWeight: '800' },
  storeButtonLarge: { color: colors.background, fontSize: 17, fontWeight: '900' },
  storeButtonSmallDark: { color: '#BFC3D0', fontSize: 9, fontWeight: '800' },
  storeButtonLargeDark: { color: colors.text, fontSize: 17, fontWeight: '900' },
  storeButtonSmallLight: { color: '#607080' },
  storeButtonLargeLight: { color: '#172033' },
  websiteSecondaryCTALight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  websiteTrustRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 20 },
  websiteTrustItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  websiteTrustText: { color: '#C3C6D3', fontSize: 12, fontWeight: '700' },
  websiteTrustTextLight: { color: '#4F5D6C' },
  websitePhonePreview: {
    width: screenWidth < 760 ? '90%' : 360,
    height: screenWidth < 760 ? 390 : 440,
    borderRadius: 36,
    backgroundColor: '#171B28',
    borderWidth: 8,
    borderColor: '#242938',
    marginLeft: screenWidth < 760 ? 0 : 46,
    marginTop: screenWidth < 760 ? 36 : 0,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
  },
  websitePhoneTop: { height: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  websitePhoneCamera: { width: 56, height: 18, borderRadius: 9, backgroundColor: '#090D18', alignSelf: 'center', marginLeft: '42%' },
  websitePhoneTime: { color: colors.text, fontSize: 11, fontWeight: '900' },
  websiteScannerCard: { height: 220, borderRadius: 22, backgroundColor: '#30291E', borderWidth: 1, borderColor: '#5A4A31', padding: 14 },
  websiteScannerTopLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  websiteScannerLabel: { color: colors.gold, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  websiteScannerFrame: { height: 150, marginTop: 8, borderRadius: 18, borderWidth: 1, borderColor: '#6D623F', backgroundColor: '#111621', justifyContent: 'center', alignItems: 'center' },
  websiteScannerCornerOne: { position: 'absolute', left: 18, top: 22, width: 38, height: 38, borderTopWidth: 3, borderLeftWidth: 3, borderColor: colors.text, borderTopLeftRadius: 8 },
  websiteScannerCornerTwo: { position: 'absolute', right: 18, bottom: 22, width: 38, height: 38, borderBottomWidth: 3, borderRightWidth: 3, borderColor: colors.text, borderBottomRightRadius: 8 },
  websiteScannerLine: { width: 190, height: 2, backgroundColor: colors.gold, shadowColor: colors.gold, shadowOpacity: 0.8, shadowRadius: 8 },
  websiteProductResult: { height: 118, borderRadius: 22, backgroundColor: '#202533', marginTop: 12, padding: 14 },
  websiteResultStatus: { alignSelf: 'flex-start', borderRadius: 13, backgroundColor: '#4A3822', paddingHorizontal: 9, paddingVertical: 5 },
  websiteResultStatusText: { color: colors.gold, fontSize: 11, fontWeight: '900' },
  websiteResultName: { color: colors.text, fontSize: 16, fontWeight: '900', marginTop: 8 },
  websiteResultMeta: { color: colors.muted, fontSize: 11, marginTop: 4 },
  websiteMetrics: { width: '100%', maxWidth: 1180, minHeight: 112, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#252A38', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginHorizontal: 20 },
  websiteMetricsLight: { borderColor: '#DDE3EA' },
  websiteMetric: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  websiteMetricValue: { color: colors.gold, fontSize: 28, fontWeight: '900' },
  websiteMetricLabel: { color: '#AEB2C1', fontSize: 12, textAlign: 'center', marginTop: 4 },
  websiteMetricLabelLight: { color: '#607080' },
  websiteSection: { width: '100%', maxWidth: 1180, paddingHorizontal: screenWidth < 760 ? 20 : 28, paddingVertical: 72 },
  websiteSectionKicker: { color: colors.gold, fontSize: 12, fontWeight: '900', letterSpacing: 1.4 },
  websiteSectionTitle: { color: colors.text, fontSize: screenWidth < 760 ? 34 : 48, lineHeight: screenWidth < 760 ? 40 : 54, fontWeight: '900', marginTop: 10, maxWidth: 680 },
  websiteSectionTitleLight: { color: '#172033' },
  websiteFeatureGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 28 },
  websiteFeatureCard: { width: screenWidth < 560 ? '100%' : screenWidth < 980 ? '48%' : '23.5%', minHeight: 220, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 18 },
  websiteFeatureCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  websiteFeatureIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#30291E', alignItems: 'center', justifyContent: 'center' },
  websiteFeatureIconLight: { backgroundColor: '#FFF4CC' },
  websiteFeatureTitle: { color: colors.text, fontSize: 18, fontWeight: '900', marginTop: 18 },
  websiteFeatureTitleLight: { color: '#172033' },
  websiteFeatureText: { color: '#AEB2C1', fontSize: 14, lineHeight: 21, marginTop: 8 },
  websiteFeatureTextLight: { color: '#66756F' },
  websiteSubmitBanner: { width: '90%', maxWidth: 1124, minHeight: 220, borderRadius: 28, backgroundColor: '#30291E', borderWidth: 1, borderColor: '#5A4A31', padding: screenWidth < 760 ? 24 : 38, flexDirection: screenWidth < 760 ? 'column' : 'row', alignItems: 'center', gap: 24 },
  websiteSubmitBannerLight: { backgroundColor: '#FFF9EC', borderColor: '#E3C989' },
  websiteSubmitTitle: { color: colors.text, fontSize: screenWidth < 760 ? 32 : 42, fontWeight: '900', marginTop: 8 },
  websiteSubmitTitleLight: { color: '#172033' },
  websiteSubmitText: { color: '#C1B6A3', fontSize: 16, lineHeight: 24, marginTop: 8, maxWidth: 620 },
  websiteSubmitTextLight: { color: '#5C6878' },
  websiteSubmitCTA: { minWidth: 190, height: 54, borderRadius: 27, backgroundColor: colors.gold, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  websiteSubmitCTAText: { color: colors.background, fontSize: 15, fontWeight: '900' },
  websiteFooter: { width: '100%', maxWidth: 1180, minHeight: 180, marginTop: 56, borderTopWidth: 1, borderTopColor: '#252A38', flexDirection: screenWidth < 760 ? 'column' : 'row', justifyContent: 'space-between', paddingHorizontal: screenWidth < 760 ? 20 : 28, paddingVertical: 34, gap: 24 },
  websiteFooterLight: { borderTopColor: '#DDE3EA' },
  websiteFooterBrand: { color: colors.text, fontSize: 20, fontWeight: '900' },
  websiteFooterBrandLight: { color: '#172033' },
  websiteFooterText: { color: '#8D92A4', fontSize: 13, marginTop: 6 },
  websiteFooterTextLight: { color: '#607080' },
  websiteFooterLinks: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  websiteFooterLink: { color: '#C6CAD7', fontSize: 13, fontWeight: '800' },
  websiteFooterLinkLight: { color: '#607080' },
  webSearchContent: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: screenWidth < 760 ? 16 : 28, paddingTop: 28, paddingBottom: 48 },
  webSearchHero: { width: '100%', maxWidth: 900, alignSelf: 'center', alignItems: 'center', paddingVertical: 28 },
  webSearchTitle: { color: colors.text, fontSize: screenWidth < 760 ? 34 : 48, lineHeight: screenWidth < 760 ? 40 : 54, fontWeight: '900', textAlign: 'center', marginTop: 10 },
  webSearchBar: { width: '100%', minHeight: 64, marginTop: 24, borderRadius: 32, backgroundColor: '#171B28', borderWidth: 1, borderColor: '#343A49', flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 7, gap: 10 },
  webSearchBarLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  webSearchInput: { flex: 1, minWidth: 0, height: 54, color: colors.text, fontSize: 16, outlineStyle: 'none' as never },
  webSearchButton: { height: 50, minWidth: 110, borderRadius: 25, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  webSearchButtonText: { color: colors.background, fontWeight: '900' },
  webSearchSubmitButton: { height: 50, minWidth: 220, borderRadius: 25, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 4 },
  webSearchSubmitButtonLight: { backgroundColor: '#315F91' },
  webSearchState: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  webSearchStateLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EA', borderRadius: 24 },
  webSearchStateTitle: { color: colors.text, fontSize: 21, fontWeight: '900', textAlign: 'center' },
  webSearchStateText: { color: colors.muted, fontSize: 15, textAlign: 'center' },
  webSearchResults: { width: '100%', marginTop: 12 },
  webSearchResultsTitle: { color: colors.text, fontSize: 20, fontWeight: '900', marginBottom: 14 },
  webSearchGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  webSearchCard: { width: screenWidth < 560 ? '100%' : screenWidth < 980 ? '48%' : '23.5%', minHeight: 300, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 14 },
  webSearchCardLight: { backgroundColor: '#FFFFFF', borderColor: '#DDE3EA' },
  webSearchImage: { height: 155, borderRadius: 14, backgroundColor: '#EEF2F6', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  webSearchImageContent: { width: '100%', height: '100%' },
  webSearchStatus: { marginTop: 12, borderWidth: 0, backgroundColor: '#171B28' },
  webSearchCardTitle: { color: colors.text, fontSize: 16, fontWeight: '900', marginTop: 10, minHeight: 38 },
  webSearchCardBrand: { color: colors.muted, fontSize: 13, marginTop: 4 },
  webSearchBarcode: { color: colors.muted, fontSize: 12, marginTop: 8 },
  webSearchIngredients: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 8, minHeight: 36 },
  webSearchReason: { color: '#C6CAD7', fontSize: 11, lineHeight: 16, marginTop: 4 },
  webSearchExplanation: { color: colors.text, fontSize: 12, lineHeight: 18, marginTop: 8 },
  webSearchMatched: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 6 },
  webSearchCertainty: { color: colors.orange, fontSize: 11, fontWeight: '900', marginTop: 8 },
});
