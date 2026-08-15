import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View, Text, TextInput, ScrollView, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, Modal, Platform, KeyboardAvoidingView,
  Dimensions, useWindowDimensions, DeviceEventEmitter, Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ticketService, tripService, tourService, paymentMethodService, currencyService, hotelService } from '../../src/services/services';
import { addToQueue, cacheFormData, getCachedFormData } from '../../src/services/offlineStorage';
import { generateSerialNumber } from '../../src/utils/serialUtils';
import PrinterModal from '../../src/components/PrinterModal';
import { notificationService } from '../../src/services/notificationService';
import * as Network from 'expo-network';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import {
  ChevronLeft, MapPin, Building, ChevronDown, Check,
  Clock, AlertCircle, DollarSign, Search, CalendarX, Plus,
  Info, CheckCircle2, XCircle, HelpCircle, AlertTriangle
} from 'lucide-react-native';
import DrawerMenu from '../../src/components/DrawerMenu';
import { rs, rf, ri } from '../../src/theme/responsive';
import { shadows } from '../../src/theme/tokens';

const { width } = Dimensions.get('window');
const isMobile = width < 768;


// --- Custom Components ---

function Block({ children, style }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(THEME, width);
  return (
    <View style={[styles.block, style]}>
      {children}
    </View>
  );
}

function Label({ text, required }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(THEME, width);
  return (
    <Text style={styles.label}>
      {text}
      {required && <Text style={{ color: THEME.danger }}> *</Text>}
    </Text>
  );
}

function DarkInput({ value, onChangeText, placeholder, icon: Icon, rightIcon: RightIcon, keyboardType = 'default', editable = true, style }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(THEME, width);
  return (
    <View style={[styles.inputContainer, style, !editable && { opacity: 0.7 }]}>
      {Icon && <Icon size={16} color={THEME.textMuted} style={styles.inputIconLeft} />}
      <TextInput
        style={[styles.input, Icon && { paddingLeft: 36 }, RightIcon && { paddingRight: 36 }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={THEME.textMuted}
        keyboardType={keyboardType}
        editable={editable}
      />
      {RightIcon && <RightIcon size={16} color={THEME.textMuted} style={styles.inputIconRight} />}
    </View>
  );
}

function SearchableSelect({ label, value, options, onSelect, placeholder = 'Select...', icon: Icon }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(THEME, width);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selectedOption = options.find(o => String(o.value) === String(value));
  const filteredOptions = options.filter(opt => opt.label.toLowerCase().includes(search.toLowerCase()));

  return (
    <>
      <TouchableOpacity style={styles.inputContainer} activeOpacity={0.7} onPress={() => { setSearch(''); setOpen(true); }}>
        <ChevronDown size={16} color={THEME.textMuted} style={styles.inputIconLeft} />
        <Text style={[styles.input, !selectedOption && { color: THEME.textMuted }, { paddingLeft: 36, paddingRight: Icon ? 36 : 12, textAlign: 'center', textAlignVertical: 'center', lineHeight: width >= 600 ? 48 : 44 }]}>
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        {Icon && <Icon size={16} color={THEME.textMuted} style={styles.inputIconRight} />}
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View
            style={styles.modalContent}
            onStartShouldSetResponder={() => true}
          >
            <Text style={styles.modalTitle}>{label}</Text>

            <View style={[styles.inputContainer, { marginBottom: 16 }]}>
              <Search size={16} color={THEME.textMuted} style={styles.inputIconLeft} />
              <TextInput
                style={[styles.input, { paddingLeft: 36 }]}
                placeholder="Search..."
                placeholderTextColor={THEME.textMuted}
                value={search}
                onChangeText={setSearch}
              />
            </View>

            <ScrollView style={{ maxHeight: 300 }}>
              {filteredOptions.length === 0 ? (
                <Text style={styles.noResults}>No results found</Text>
              ) : (
                filteredOptions.map(opt => {
                  const isSelected = String(value) === String(opt.value);
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.optionBtn, isSelected && styles.optionBtnActive]}
                      onPress={() => { onSelect(opt.value); setOpen(false); }}
                    >
                      {isSelected && <Check size={16} color={THEME.primary} />}
                      <Text style={[styles.optionText, isSelected && styles.optionTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

function DarkSelect({ value, options, onSelect, placeholder = 'Select...', style }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(THEME, width);
  const [open, setOpen] = useState(false);
  const selectedOption = options.find(o => String(o.value) === String(value));

  return (
    <>
      <TouchableOpacity style={[styles.inputContainer, style]} activeOpacity={0.7} onPress={() => setOpen(true)}>
        <ChevronDown size={16} color={THEME.textMuted} style={styles.inputIconLeft} />
        <Text style={[styles.input, !selectedOption && { color: THEME.textMuted }, { paddingLeft: 36, paddingRight: 12, textAlign: 'center', textAlignVertical: 'center', lineHeight: width >= 600 ? 48 : 44 }]}>
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View
            style={styles.modalContent}
            onStartShouldSetResponder={() => true}
          >
            <ScrollView style={{ maxHeight: 250 }}>
              {options.map(opt => {
                const isSelected = String(value) === String(opt.value);
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.optionBtn, isSelected && styles.optionBtnActive]}
                    onPress={() => { onSelect(opt.value); setOpen(false); }}
                  >
                    {isSelected && <Check size={16} color={THEME.primary} />}
                    <Text style={[styles.optionText, isSelected && styles.optionTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

function TogglePill({ label, active, onPress }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(THEME, width);
  return (
    <TouchableOpacity
      style={[styles.pillBtn, active && styles.pillBtnActive]}
      onPress={onPress}
    >
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
      <View style={[styles.pillDot, active && styles.pillDotActive]} />
    </TouchableOpacity>
  );
}

function CheckboxRight({ label, checked, onPress }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(THEME, width);
  return (
    <TouchableOpacity style={styles.checkboxContainer} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.checkboxBox, checked && styles.checkboxChecked]}>
        {checked && <Check size={12} color={THEME.surface} />}
      </View>
      <Text style={styles.checkboxLabel}>{label}</Text>
    </TouchableOpacity>
  );
}



export default function AddTicketScreen() {
  const { THEME, themeName, toggleTheme } = useTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(THEME, width);
  const isTablet = width >= 600;
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [checkingTrips, setCheckingTrips] = useState(true);
  const [showNoTripsModal, setShowNoTripsModal] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const isOnlineRef = useRef(true);

  const [trips, setTrips] = useState([]);
  const [tours, setTours] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [rates, setRates] = useState([]);
  const [hotels, setHotels] = useState([]);

  // Printer state
  const [printTicket, setPrintTicket] = useState(null);

  // UI Toggles
  const [showEmail, setShowEmail] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [showClient, setShowClient] = useState(false);
  const [includeGuide, setIncludeGuide] = useState(false);
  const [includeTour, setIncludeTour] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);

  // Custom Alert / Confirm / Toast States
  const [toast, setToast] = useState({ visible: false, message: '', type: 'success' });
  const [alertConfig, setAlertConfig] = useState({ visible: false, title: '', text: '', icon: 'info', onOk: null });
  const [confirmConfig, setConfirmConfig] = useState({ visible: false, title: '', text: '', icon: 'question', onConfirm: null, onCancel: null });

  const showToast = (message, type = 'success') => {
    setToast({ visible: true, message, type });
    setTimeout(() => {
      setToast(prev => ({ ...prev, visible: false }));
    }, 3000);
  };

  const showAlert = (title, text, icon = 'info', onOk = null) => {
    setAlertConfig({ visible: true, title, text, icon, onOk });
  };

  const showConfirm = (title, text, onConfirm, icon = 'question', onCancel = null) => {
    setConfirmConfig({ visible: true, title, text, icon, onConfirm, onCancel });
  };

  const [form, setForm] = useState({
    trip: '',
    hotel: '',
    isPrivateAddress: false,
    roomNumber: '',
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    price: '',
    paid: '',
    currency: 'USD',
    paymentMethod: '',
    deliveryLocation: '',
    deliveryTime: '',
    deliveryDate: 'today',
    guidePercentage: '',
    tour: '',
    note: '',
    deliveryMethods: {
      link: { enabled: false },
      edit: { enabled: false },
      usb: { enabled: false },
      cd: { enabled: false },
      smallFrame: { enabled: false },
      bigFrame: { enabled: false },
      photoBook: { enabled: false },
      photo: { enabled: false },
      print: { enabled: false },
      mug: { enabled: false },
      video: { enabled: false },
    }
  });

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleDelivery = (key) => setForm(f => {
    const currentlyEnabled = f.deliveryMethods[key]?.enabled;
    const isLinkOrVideo = key === 'link' || key === 'video';
    return {
      ...f,
      deliveryMethods: {
        ...f.deliveryMethods,
        [key]: {
          enabled: !currentlyEnabled,
          quantity: !currentlyEnabled && !isLinkOrVideo ? '1' : f.deliveryMethods[key]?.quantity
        }
      }
    };
  });
  const updateDeliveryQuantity = (key, val) => setForm(f => ({
    ...f,
    deliveryMethods: {
      ...f.deliveryMethods,
      [key]: { ...f.deliveryMethods[key], quantity: val }
    }
  }));

  const loadAndCheck = useCallback(async () => {
    setDataLoading(true);
    setCheckingTrips(true);
    let loadedTrips = [];
    try {
      const online = (await Network.getNetworkStateAsync()).isConnected;
      setIsOnline(online);
      isOnlineRef.current = online;

      if (online) {
        try {
          const [tripsRes, toursRes, pmRes, ratesRes, hotelsRes] = await Promise.all([
            tripService.getToday(),
            tourService.getAll(),
            paymentMethodService.getAll(),
            currencyService.getRates(),
            hotelService.getAll(),
          ]);

          loadedTrips = Array.isArray(tripsRes.data?.data) ? tripsRes.data.data : [];
          const loadedTours = Array.isArray(toursRes.data?.data) ? toursRes.data.data : [];
          const loadedPms = Array.isArray(pmRes.data?.data) ? pmRes.data.data : [];
          const loadedRates = Array.isArray(ratesRes.data?.data) ? ratesRes.data.data : [];
          const loadedHotels = Array.isArray(hotelsRes.data?.data) ? hotelsRes.data.data : [];

          setTrips(loadedTrips);
          setTours(loadedTours);
          setPaymentMethods(loadedPms);
          setRates(loadedRates);
          setHotels(loadedHotels);

          await cacheFormData('trips', loadedTrips);
          await cacheFormData('tours', loadedTours);
          await cacheFormData('paymentMethods', loadedPms);
          await cacheFormData('rates', loadedRates);
          await cacheFormData('hotels', loadedHotels);
        } catch (apiErr) {
          console.warn('[AddTicket] Online fetch failed, falling back to cache:', apiErr.message);
          const cachedTrips = (await getCachedFormData('trips')) || (await getCachedFormData('assigned_trips'));
          const cachedTours = await getCachedFormData('tours');
          const cachedPms = await getCachedFormData('paymentMethods');
          const cachedRates = await getCachedFormData('rates');
          const cachedHotels = await getCachedFormData('hotels');

          loadedTrips = Array.isArray(cachedTrips) ? cachedTrips : [];
          setTrips(loadedTrips);
          setTours(Array.isArray(cachedTours) ? cachedTours : []);
          setPaymentMethods(Array.isArray(cachedPms) ? cachedPms : []);
          setRates(Array.isArray(cachedRates) ? cachedRates : []);
          setHotels(Array.isArray(cachedHotels) ? cachedHotels : []);
        }
      } else {
        const cachedTrips = (await getCachedFormData('trips')) || (await getCachedFormData('assigned_trips'));
        const cachedTours = await getCachedFormData('tours');
        const cachedPms = await getCachedFormData('paymentMethods');
        const cachedRates = await getCachedFormData('rates');
        const cachedHotels = await getCachedFormData('hotels');

        loadedTrips = Array.isArray(cachedTrips) ? cachedTrips : [];
        setTrips(loadedTrips);
        setTours(Array.isArray(cachedTours) ? cachedTours : []);
        setPaymentMethods(Array.isArray(cachedPms) ? cachedPms : []);
        setRates(Array.isArray(cachedRates) ? cachedRates : []);
        setHotels(Array.isArray(cachedHotels) ? cachedHotels : []);
      }

      if (user && (user.role === 'photographer' || user.role === 'photographer-responsible')) {
        if (loadedTrips.length === 0) {
          Alert.alert(
            'تنبيه',
            'أنت غير مسند لأي رحلة اليوم. لا يمكنك إضافة تذاكر حتى يتم إسنادك إلى رحلة من مدير النظام.',
            [{ text: 'حسناً', onPress: () => router.replace('/(tabs)') }]
          );
        } else {
          if (!form.trip && loadedTrips.length > 0) {
            // Auto-select the trip closest to the current time
            const now = new Date();
            let closestTrip = loadedTrips[0];
            let minDiff = Math.abs(new Date(closestTrip.tripDate) - now);

            for (let i = 1; i < loadedTrips.length; i++) {
              const diff = Math.abs(new Date(loadedTrips[i].tripDate) - now);
              if (diff < minDiff) {
                minDiff = diff;
                closestTrip = loadedTrips[i];
              }
            }
            set('trip', closestTrip._id);
          }
        }
      }
    } catch (err) {
      console.warn('[AddTicket] Load error:', err.message);
    } finally {
      setDataLoading(false);
      setCheckingTrips(false);
    }
  }, [user]);

  // Initial data load
  useEffect(() => {
    loadAndCheck();
  }, [loadAndCheck]);

  // Network reconnection watcher: when the device comes back online,
  // automatically refresh trips/tours/hotels with fresh server data.
  useEffect(() => {
    let isMounted = true;
    const interval = setInterval(async () => {
      const state = await Network.getNetworkStateAsync();
      const onlineNow = state.isConnected ?? true;

      if (isMounted && onlineNow !== isOnlineRef.current) {
        isOnlineRef.current = onlineNow;
        setIsOnline(onlineNow);

        // Connection was just restored — silently re-fetch fresh data
        if (onlineNow) {
          console.log('[AddTicket] Connection restored — refreshing trips and form data...');
          loadAndCheck();
        }
      }
    }, 4000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [loadAndCheck]);

  const handleSubmit = async () => {
    // 1. Validate required fields
    const missingFields = [];
    if (!form.trip) missingFields.push('Trip Selection');
    if (!form.hotel) missingFields.push('Hotel');
    if (!form.roomNumber) missingFields.push('Room Number');
    if (!form.deliveryTime) missingFields.push('Delivery Time');
    if (!form.paymentMethod) missingFields.push('Payment Method');
    if (!form.price) missingFields.push('Price');
    if (includeTour && !form.tour) missingFields.push('Selected Tour');
    if (includeGuide && !form.guidePercentage) missingFields.push('Guide Commission %');

    if (missingFields.length > 0) {
      showAlert(
        'Required Fields',
        `Please fill in all required fields:\n• ${missingFields.join('\n• ')}`,
        'warning'
      );
      return;
    }

    const selectedTripObj = trips.find(t => t._id === form.trip);
    if (!selectedTripObj) {
      showAlert('Attention', 'Selected trip not found', 'warning');
      return;
    }

    // Format tripTime and date fields from selected trip date
    const tripDate = new Date(selectedTripObj.tripDate);
    let tripTime = '-';
    let tripDay = null, tripMonth = null, tripYear = null;
    if (!isNaN(tripDate.getTime())) {
      const hours = String(tripDate.getHours()).padStart(2, '0');
      const minutes = String(tripDate.getMinutes()).padStart(2, '0');
      tripTime = `${hours}:${minutes}`;
      tripDay   = tripDate.getDate();
      tripMonth = tripDate.getMonth() + 1;
      tripYear  = tripDate.getFullYear();
    }

    // Boat name from the populated trip
    const tripBoatName =
      selectedTripObj.boatId?.name ||
      selectedTripObj.submarineId?.name ||
      selectedTripObj.boatName ||
      'Sharks Trip';

    // Format delivery methods with quantities for Zod validation compatibility
    const formattedDeliveryMethods = {
      cd: { enabled: !!form.deliveryMethods?.cd?.enabled, quantity: form.deliveryMethods?.cd?.quantity || 0 },
      usb: { enabled: !!form.deliveryMethods?.usb?.enabled, quantity: form.deliveryMethods?.usb?.quantity || 0 },
      link: { enabled: !!form.deliveryMethods?.link?.enabled, quantity: form.deliveryMethods?.link?.quantity || 1 },
      edit: { enabled: !!form.deliveryMethods?.edit?.enabled, quantity: form.deliveryMethods?.edit?.quantity || 1 },
      bigFrame: { enabled: !!form.deliveryMethods?.bigFrame?.enabled, quantity: form.deliveryMethods?.bigFrame?.quantity || 0 },
      smallFrame: { enabled: !!form.deliveryMethods?.smallFrame?.enabled, quantity: form.deliveryMethods?.smallFrame?.quantity || 0 },
      photoBook: { enabled: !!form.deliveryMethods?.photoBook?.enabled, quantity: form.deliveryMethods?.photoBook?.quantity || 0 },
      mug: { enabled: !!form.deliveryMethods?.mug?.enabled, quantity: form.deliveryMethods?.mug?.quantity || 0 },
      print: { enabled: !!form.deliveryMethods?.print?.enabled, quantity: form.deliveryMethods?.print?.quantity || 0 },
      photoOnly: { enabled: !!form.deliveryMethods?.photo?.enabled, quantity: form.deliveryMethods?.photo?.quantity || 0 },
    };

    const hasVideo = !!form.deliveryMethods?.video?.enabled;

    const egpRate = rates.find((r) => r.currency === form.currency)?.rateToEGP || 1;
    const priceInEGP = (parseFloat(form.price) || 0) * egpRate;
    const rest = (parseFloat(form.price) || 0) - (parseFloat(form.paid) || 0);

    const payload = {
      ...form,
      includeEmail: showEmail,
      isPrivateAddress: form.isPrivateAddress,
      price: parseFloat(form.price) || 0,
      paid: parseFloat(form.paid) || 0,
      priceInEGP,
      rest: Math.max(0, rest),
      tripTime,
      // Date fields for the BLE printer receipt
      day:   tripDay,
      month: tripMonth,
      year:  tripYear,
      // Boat name for the BLE printer receipt
      boatName: tripBoatName,
      // Photographers from the selected trip (populated objects with firstName, nickName, etc.)
      photographers: selectedTripObj.photographers || [],
      deliveryMethods: formattedDeliveryMethods,
      hasVideo,
      // Format tour and guidePercentage correctly to avoid Zod schema validation errors
      tour: includeTour && form.tour ? form.tour : null,
      guidePercentage: includeGuide && form.guidePercentage ? parseFloat(form.guidePercentage) || 0 : 0,
    };

    setLoading(true);
    try {
      const online = (await Network.getNetworkStateAsync()).isConnected;
      if (online) {
        const res = await ticketService.create(payload);
        showToast('Ticket added successfully!', 'success');
        DeviceEventEmitter.emit('tickets-updated');
        
        // Always prompt to print after creating successfully online
        showConfirm(
          'Ticket Saved',
          'Would you like to print this ticket now?',
          () => setPrintTicket(res.data.data),
          'printer',
          () => router.replace('/(tabs)')
        );
      } else {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        const deviceUuid = await AsyncStorage.getItem('device_uuid');
        payload.serialNumber = generateSerialNumber(user?._id || user?.id, deviceUuid);
        const localId = await addToQueue({ type: 'CREATE', data: payload });
        payload._id = `offline_${localId}`;
        showToast('Saved offline. Will sync when online.', 'info');
        DeviceEventEmitter.emit('tickets-updated');
        
        // Immediate local notification alert for UX confirmation
        await notificationService.scheduleLocal(
          '💾 تم حفظ التذكرة أوفلاين',
          `تذكرة رقم (${payload.serialNumber}) محفوظة بنجاح وسوف تتزامن تلقائياً.`,
          { route: '/(tabs)' }
        );

        showConfirm(
          'Offline Ticket Saved',
          'Would you like to print this offline ticket now?',
          () => setPrintTicket(payload),
          'printer',
          () => router.replace('/(tabs)')
        );
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.response?.data?.error || err.message;
      console.error('[AddTicket] Submit error details:', err.response?.data || err);
      showAlert('Error', errorMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const selectedTrip = trips.find(t => t._id === form.trip);
  const getTripTimeStr = (dateVal) => {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    return ` - ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const tripLabel = selectedTrip
    ? `${selectedTrip.boatId?.name || selectedTrip.submarineId?.name || selectedTrip.speedId?.name || selectedTrip.supplierId?.name || 'رحلة'}${getTripTimeStr(selectedTrip.tripDate)}`
    : 'No trip assigned';

  if (dataLoading || checkingTrips) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0a3561', justifyContent: 'center', alignItems: 'center', gap: 16 }}>
        <Image source={require('../../assets/logo_white.png')} style={{ width: 72, height: 72, resizeMode: 'contain' }} />
        <Text style={{ fontSize: 22, fontWeight: '900', color: '#fff', letterSpacing: 0.6 }}>Sharks Group</Text>
        <Text style={{ fontSize: 13, color: 'rgba(255,255,255,0.65)', fontWeight: '600' }}>جاري تحميل بيانات الرحلات...</Text>
        <ActivityIndicator size="large" color="rgba(255,255,255,0.85)" style={{ marginTop: 8 }} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: THEME.bg }} edges={['top']}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

        {/* HEADER */}
        <View style={styles.headerContainer}>
          <View style={styles.headerRow}>
            <View style={styles.headerTitleContainer}>
              <Plus color={THEME.primary} size={24} />
              <Text style={styles.headerTitle}>إضافة تذكرة</Text>
            </View>
            <View style={styles.headerActions}>
              <DrawerMenu />
              <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.backBtn}>
                <ChevronLeft size={20} color={THEME.text} />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.headerSubtitle}>إنشاء تذكرة جديدة وإضافتها للنظام</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>

          {/* 1. TRIP SELECTION */}
          <Block style={{ borderColor: THEME.border, borderWidth: 1, backgroundColor: 'transparent' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 8 }}>
              <Label text="TRIP SELECTION" required />
            </View>
            <View style={[styles.inputContainer, { backgroundColor: THEME.bg }]}>
              <MapPin size={16} color={THEME.primary} style={styles.inputIconLeft} />
              <TextInput
                style={[styles.input, { color: THEME.text, fontWeight: '700', paddingLeft: 36, textAlign: 'left' }]}
                value={tripLabel}
                editable={false}
              />
            </View>
          </Block>

          {/* 2. HOTEL & DELIVERY */}
          <Block>
            <View style={styles.gridRow}>
              <View style={[styles.gridCol, { width: isTablet ? '68%' : '100%', marginBottom: 16 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Label text={form.isPrivateAddress ? "Private Address" : "Hotel"} required />
                  <CheckboxRight 
                    label="Private Address" 
                    checked={form.isPrivateAddress} 
                    onPress={() => setForm(f => ({ ...f, isPrivateAddress: !f.isPrivateAddress, hotel: '', deliveryLocation: '', deliveryTime: '' }))} 
                  />
                </View>
                {form.isPrivateAddress ? (
                  <DarkInput 
                    value={form.hotel} 
                    onChangeText={(v) => set('hotel', v)} 
                    placeholder="Enter private address" 
                    icon={MapPin} 
                  />
                ) : (
                  <SearchableSelect
                    value={form.hotel}
                    onSelect={(v) => {
                      const h = hotels.find(x => x.name === v);
                      setForm(f => ({ ...f, hotel: v, deliveryLocation: h?.defaultLocation || f.deliveryLocation, deliveryTime: h?.defaultTime || f.deliveryTime }));
                    }}
                    options={(Array.isArray(hotels) ? hotels : []).map(h => ({ value: h.name, label: h.name }))}
                    placeholder="Enter hotel name"
                    icon={Building}
                  />
                )}
              </View>
              <View style={[styles.gridCol, { width: isTablet ? '28%' : '100%', marginBottom: 16 }]}>
                <Label text="Room Number" required />
                <DarkInput value={form.roomNumber} onChangeText={(v) => set('roomNumber', v)} placeholder="Enter room number" keyboardType="numeric" />
              </View>
            </View>

            <View style={styles.gridRow}>
              <View style={[styles.gridCol, { width: isTablet ? '31%' : '100%', marginBottom: 16 }]}>
                <Label text="Delivery Date" required />
                <View style={styles.dateToggle}>
                  <TouchableOpacity style={[styles.dateBtn, form.deliveryDate === 'today' && styles.dateBtnActive]} onPress={() => set('deliveryDate', 'today')}>
                    <Text style={[styles.dateText, form.deliveryDate === 'today' && styles.dateTextActive]}>Today</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.dateBtn, form.deliveryDate === 'tomorrow' && styles.dateBtnActive]} onPress={() => set('deliveryDate', 'tomorrow')}>
                    <Text style={[styles.dateText, form.deliveryDate === 'tomorrow' && styles.dateTextActive]}>Tomorrow</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <View style={[styles.gridCol, { width: isTablet ? '31%' : '100%', marginBottom: 16 }]}>
                <Label text="Delivery Time" required />
                <TouchableOpacity 
                  activeOpacity={0.7} 
                  onPress={() => form.isPrivateAddress && setTimePickerOpen(true)}
                  style={{ width: '100%' }}
                >
                  <View pointerEvents="none">
                    <DarkInput value={form.deliveryTime} placeholder="00 : 00" style={{ textAlign: 'center' }} editable={false} />
                  </View>
                </TouchableOpacity>
              </View>
              <View style={[styles.gridCol, { width: isTablet ? '31%' : '100%', marginBottom: 16 }]}>
                <Label text="Delivery Location" required={!form.isPrivateAddress} />
                <DarkInput value={form.deliveryLocation} onChangeText={(v) => set('deliveryLocation', v)} placeholder="Enter delivery location" icon={MapPin} editable={form.isPrivateAddress} />
              </View>
            </View>
          </Block>

          {/* 3. CLIENT INFO TOGGLES */}
          <Block>
            <View style={styles.pillsRow}>
              <TogglePill label="CLIENT NAME" active={showClient} onPress={() => setShowClient(!showClient)} />
              <TogglePill label="PHONE" active={showPhone} onPress={() => setShowPhone(!showPhone)} />
              <TogglePill label="EMAIL" active={showEmail} onPress={() => setShowEmail(!showEmail)} />
            </View>

            {(showEmail || showPhone || showClient) && (
              <View style={{
                marginTop: 16,
                flexDirection: isTablet ? 'row-reverse' : 'column',
                flexWrap: 'wrap',
                gap: 12
              }}>
                {showClient && <DarkInput value={form.clientName} onChangeText={v => set('clientName', v)} placeholder="Client Name" style={{ flex: isTablet ? 1 : undefined, minWidth: isTablet ? 150 : '100%' }} />}
                {showPhone && <DarkInput value={form.clientPhone} onChangeText={v => set('clientPhone', v)} placeholder="Phone Number" keyboardType="phone-pad" style={{ flex: isTablet ? 1 : undefined, minWidth: isTablet ? 150 : '100%' }} />}
                {showEmail && <DarkInput value={form.clientEmail} onChangeText={v => set('clientEmail', v)} placeholder="Email Address" keyboardType="email-address" style={{ flex: isTablet ? 1 : undefined, minWidth: isTablet ? 150 : '100%' }} />}
              </View>
            )}
          </Block>

          {/* 4. FINANCE */}
          <Block>
            <View style={[styles.gridRow, { alignItems: 'flex-end' }]}>
              <View style={[styles.gridCol, { width: isTablet ? '30%' : '100%', marginBottom: 16 }]}>
                <Label text="PAYMENT METHOD" required />
                <DarkSelect value={form.paymentMethod} onSelect={v => set('paymentMethod', v)} options={(Array.isArray(paymentMethods) ? paymentMethods : []).map(p => ({ value: p._id, label: p.name }))} style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }} />
              </View>
              <View style={[styles.gridCol, { width: isTablet ? '15%' : '100%', marginBottom: 16 }]}>
                <Label text="CURRENCY" />
                <DarkSelect value={form.currency} onSelect={v => set('currency', v)} options={[
                  { value: 'USD', label: 'USD' },
                  { value: 'EGP', label: 'EGP' },
                  ...(Array.isArray(rates) ? rates : [])
                    .filter(r => r.currency !== 'USD' && r.currency !== 'EGP')
                    .map(r => ({ value: r.currency, label: r.currency }))
                ]} style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }} />
              </View>
              <View style={[styles.gridCol, { width: isTablet ? '15%' : '100%', marginBottom: 16 }]}>
                <Label text="PRICE" required />
                <DarkInput
                  value={form.price}
                  onChangeText={v => {
                    set('price', v);
                    const newPrice = parseFloat(v) || 0;
                    const currentPaid = parseFloat(form.paid) || 0;
                    if (currentPaid > newPrice) {
                      set('paid', String(newPrice));
                    }
                  }}
                  placeholder="Price" icon={DollarSign} keyboardType="decimal-pad" style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }}
                />
              </View>
              <View style={[styles.gridCol, { width: isTablet ? '15%' : '100%', marginBottom: 16 }]}>
                <Label text="PAID" />
                <DarkInput
                  value={form.paid}
                  onChangeText={v => {
                    const maxPrice = parseFloat(form.price) || 0;
                    const currentPaid = parseFloat(v) || 0;
                    if (currentPaid > maxPrice) {
                      set('paid', String(maxPrice));
                    } else {
                      set('paid', v);
                    }
                  }}
                  placeholder="Paid" icon={Check} keyboardType="decimal-pad" style={{ backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }}
                />
              </View>
              <View style={[styles.gridCol, { width: isTablet ? '15%' : '100%', marginBottom: 16 }]}>
                <Label text="REMAINING" />
                <View style={[styles.inputContainer, { backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 }]}>
                  <AlertCircle size={16} color={THEME.warning} style={styles.inputIconLeft} />
                  <TextInput style={[styles.input, { color: THEME.text, textAlign: 'right', fontWeight: 'bold' }]} value={String(Math.max(0, (parseFloat(form.price) || 0) - (parseFloat(form.paid) || 0)))} editable={false} />
                </View>
              </View>
            </View>

            <View style={{ borderTopWidth: 1, borderTopColor: THEME.border, marginTop: 16, paddingTop: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 12 }}>
                <Label text="ADDITIONAL INFORMATION" />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-start', gap: 24, flexWrap: 'wrap', marginBottom: 12 }}>
                <CheckboxRight label="Guide" checked={includeGuide} onPress={() => {
                  setIncludeGuide(!includeGuide);
                  if (includeGuide) set('guidePercentage', '');
                }} />
                <CheckboxRight label="Tour" checked={includeTour} onPress={() => {
                  setIncludeTour(!includeTour);
                  if (includeTour) set('tour', '');
                }} />
              </View>

              {includeTour && (
                <View style={{ marginBottom: 16 }}>
                  <Label text="Tour" required />
                  <DarkSelect
                    value={form.tour}
                    onSelect={v => set('tour', v)}
                    options={(Array.isArray(tours) ? tours : []).map(t => ({ value: t._id, label: `${t.name} (${t.percentage}%)` }))}
                    placeholder="Select Tour"
                  />
                </View>
              )}

              {includeGuide && (
                <View style={{ marginBottom: 16 }}>
                  <Label text="Guide Commission %" required />
                  <DarkInput
                    value={form.guidePercentage}
                    onChangeText={v => set('guidePercentage', v)}
                    placeholder="Enter guide percentage (e.g. 10)"
                    keyboardType="numeric"
                  />
                </View>
              )}
            </View>
          </Block>

          {/* 5. DELIVERY METHODS */}
          <Block>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-start', marginBottom: 16 }}>
              <Text style={{ color: THEME.text, fontSize: 12, fontWeight: '700' }}>Delivery Methods</Text>
            </View>
            <View style={{ flexDirection: 'column', gap: 12 }}>
              {[
                { key: 'cd', label: 'CD' },
                { key: 'usb', label: 'USB' },
                { key: 'photoBook', label: 'Photo Book' },
                { key: 'bigFrame', label: 'Big Frame' },
                { key: 'smallFrame', label: 'Small Frame' },
                { key: 'mug', label: 'Mug' },
                { key: 'print', label: 'Print' },
                { key: 'photo', label: 'Photo' },
                { key: 'link', label: 'Link' },
                { key: 'edit', label: 'Edit' },
                { key: 'video', label: 'Video' }
              ].map(({ key, label }) => {
                const method = form.deliveryMethods[key] || { enabled: false };
                const showQuantity = method.enabled && key !== 'link' && key !== 'video' && key !== 'edit';
                return (
                  <View key={key} style={[styles.methodBox, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>
                    <TouchableOpacity style={{ paddingVertical: 4 }} onPress={() => toggleDelivery(key)}>
                      <CheckboxRight label={label} checked={method.enabled} onPress={() => toggleDelivery(key)} />
                    </TouchableOpacity>
                    {showQuantity && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: THEME.border, paddingTop: 12, marginTop: 4 }}>
                        <Text style={{ fontSize: 12, color: THEME.textMuted, fontWeight: '600' }}>Quantity</Text>
                        <TextInput
                          style={{ width: 100, height: 40, backgroundColor: THEME.bg, borderWidth: 1, borderColor: THEME.border, borderRadius: 8, textAlign: 'center', color: THEME.text, fontSize: 16, fontWeight: '700', paddingVertical: 0 }}
                          keyboardType="numeric"
                          value={String(method.quantity || '')}
                          onChangeText={(v) => updateDeliveryQuantity(key, v)}
                        />
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </Block>

          {/* 6. NOTE */}
          <Block>
            <TextInput
              style={[styles.input, { height: 80, textAlignVertical: 'top', textAlign: 'left', color: THEME.text }]}
              placeholder="Add a note for this ticket (optional)..."
              placeholderTextColor={THEME.textMuted}
              multiline
              value={form.note}
              onChangeText={v => set('note', v)}
            />
          </Block>

          {/* SUBMIT */}
          <View style={{ alignItems: 'flex-start', marginTop: 16 }}>
            <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>ADD TICKET</Text>}
            </TouchableOpacity>
          </View>

        </ScrollView>

        {/* NO TRIPS MODAL */}
        <Modal visible={showNoTripsModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Text style={{ color: THEME.text, fontSize: 16, fontWeight: '700' }}>Attention</Text>
              </View>
              <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                <CalendarX size={48} color={THEME.warning} style={{ marginBottom: 16 }} />
                <Text style={{ color: THEME.textMuted, fontSize: 14, textAlign: 'center', marginBottom: 24 }}>
                  There are no trips assigned to you today
                </Text>
                <TouchableOpacity style={styles.submitBtn} onPress={() => { setShowNoTripsModal(false); router.replace('/(tabs)'); }}>
                  <Text style={styles.submitText}>OK</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* CUSTOM ALERT MODAL */}
        <Modal visible={alertConfig.visible} transparent animationType="fade">
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
          >
            <View
              style={styles.alertContent}
              onStartShouldSetResponder={() => true}
              onClick={(e) => e.stopPropagation()}
            >
              <View style={[
                styles.alertIconBg,
                alertConfig.icon === 'success' && { backgroundColor: '#10B9811a' },
                alertConfig.icon === 'error' && { backgroundColor: '#EF44441a' },
                alertConfig.icon === 'info' && { backgroundColor: '#3B82F61a' },
                alertConfig.icon === 'warning' && { backgroundColor: '#F59E0B1a' },
              ]}>
                {alertConfig.icon === 'success' && <CheckCircle2 size={32} color="#10B981" />}
                {alertConfig.icon === 'error' && <XCircle size={32} color="#EF4444" />}
                {alertConfig.icon === 'info' && <CheckCircle2 size={32} color="#3B82F6" />}
                {alertConfig.icon === 'warning' && <AlertTriangle size={32} color="#F59E0B" />}
              </View>

              <Text style={styles.alertTitle}>
                {alertConfig.title}
              </Text>

              <Text style={styles.alertText}>
                {alertConfig.text}
              </Text>

              <TouchableOpacity
                style={[
                  styles.alertOkBtn,
                  alertConfig.icon === 'success' && { backgroundColor: '#10B981' },
                  alertConfig.icon === 'error' && { backgroundColor: '#EF4444' },
                  alertConfig.icon === 'info' && { backgroundColor: '#3B82F6' },
                  alertConfig.icon === 'warning' && { backgroundColor: '#F59E0B' },
                ]}
                activeOpacity={0.8}
                onPress={() => {
                  setAlertConfig(prev => ({ ...prev, visible: false }));
                  if (alertConfig.onOk) alertConfig.onOk();
                }}
              >
                <Text style={styles.alertOkBtnText}>OK</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* CUSTOM CONFIRM MODAL */}
        <Modal visible={confirmConfig.visible} transparent animationType="fade">
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => {
              setConfirmConfig(prev => ({ ...prev, visible: false }));
              if (confirmConfig.onCancel) confirmConfig.onCancel();
            }}
          >
            <View
              style={styles.confirmContent}
              onStartShouldSetResponder={() => true}
              onClick={(e) => e.stopPropagation()}
            >
              <View style={styles.confirmIconBg}>
                <HelpCircle size={32} color={THEME.primary} />
              </View>

              <Text style={styles.confirmTitle}>
                {confirmConfig.title}
              </Text>

              <Text style={styles.confirmText}>
                {confirmConfig.text}
              </Text>

              <View style={styles.confirmActions}>
                <TouchableOpacity
                  style={styles.confirmBtn}
                  activeOpacity={0.8}
                  onPress={() => {
                    setConfirmConfig(prev => ({ ...prev, visible: false }));
                    if (confirmConfig.onConfirm) confirmConfig.onConfirm();
                  }}
                >
                  <Text style={styles.confirmBtnText}>Yes, do it!</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.cancelBtn}
                  activeOpacity={0.8}
                  onPress={() => {
                    setConfirmConfig(prev => ({ ...prev, visible: false }));
                    if (confirmConfig.onCancel) confirmConfig.onCancel();
                  }}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* CUSTOM TOAST SYSTEM */}
        {toast.visible && (
          <View style={{
            position: 'absolute',
            top: Platform.OS === 'ios' ? 50 : 20,
            left: 16,
            right: 16,
            backgroundColor: THEME.surface,
            borderRadius: 8,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.15,
            shadowRadius: 8,
            elevation: 5,
            borderLeftWidth: 5,
            borderLeftColor: toast.type === 'success' ? '#10B981' : toast.type === 'error' ? '#EF4444' : toast.type === 'warning' ? '#F59E0B' : '#3B82F6',
            zIndex: 9999,
          }}>
            {toast.type === 'success' && <CheckCircle2 size={20} color="#10B981" />}
            {toast.type === 'error' && <XCircle size={20} color="#EF4444" />}
            {toast.type === 'warning' && <AlertCircle size={20} color="#F59E0B" />}
            {toast.type === 'info' && <Info size={20} color="#3B82F6" />}
            <Text style={{ color: THEME.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{toast.message}</Text>
          </View>
        )}
      </KeyboardAvoidingView>
      {printTicket && (
        <PrinterModal
          ticket={printTicket}
          onClose={() => {
            setPrintTicket(null);
            router.replace('/(tabs)');
          }}
        />
      )}

      {timePickerOpen && (
        <TimePickerModal
          visible={timePickerOpen}
          initialTime={form.deliveryTime}
          onSelect={(t) => set('deliveryTime', t)}
          onClose={() => setTimePickerOpen(false)}
        />
      )}
    </SafeAreaView>
  );
}

function TimePickerModal({ visible, onClose, onSelect, initialTime }) {
  const { THEME } = useTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;
  
  let initialHour = '12';
  let initialMinute = '00';
  if (initialTime && initialTime.includes(':')) {
    const parts = initialTime.split(':');
    initialHour = parts[0].padStart(2, '0');
    initialMinute = parts[1].padStart(2, '0');
  }

  const [selectedHour, setSelectedHour] = useState(initialHour);
  const [selectedMinute, setSelectedMinute] = useState(initialMinute);

  const hours = [
    '08', '09', '10', '11', '12', '13',
    '14', '15', '16', '17', '18', '19',
    '20', '21', '22', '23', '00', '01'
  ];
  const minutes = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

  return (
    <Modal visible={visible} transparent animationType="fade">
      <TouchableOpacity 
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.6)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 16
        }} 
        activeOpacity={1} 
        onPress={onClose}
      >
        <View 
          style={{
            width: isTablet ? 500 : '100%',
            backgroundColor: THEME.surface,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: THEME.border,
            padding: 20,
            maxHeight: '90%'
          }} 
          onStartShouldSetResponder={() => true}
        >
          <Text style={{
            fontSize: rf(18),
            fontWeight: '900',
            color: THEME.text,
            textAlign: 'center',
            marginBottom: 16
          }}>اختر وقت التسليم</Text>
          
          <Text style={{ color: THEME.textMuted, fontSize: rf(12), fontWeight: '700', marginBottom: 8, textAlign: 'right' }}>الساعة</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 16 }}>
            {hours.map(h => (
              <TouchableOpacity
                key={h}
                style={{
                  width: (isTablet ? 460 : width - 72) / 6 - 6,
                  height: 38,
                  backgroundColor: selectedHour === h ? THEME.primary : THEME.bg,
                  borderWidth: 1,
                  borderColor: selectedHour === h ? THEME.primary : THEME.border,
                  borderRadius: 8,
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
                onPress={() => setSelectedHour(h)}
              >
                <Text style={{ color: selectedHour === h ? '#fff' : THEME.text, fontWeight: '700', fontSize: rf(12) }}>{h}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={{ color: THEME.textMuted, fontSize: rf(12), fontWeight: '700', marginBottom: 8, textAlign: 'right' }}>الدقيقة</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 24 }}>
            {minutes.map(m => (
              <TouchableOpacity
                key={m}
                style={{
                  width: (isTablet ? 460 : width - 72) / 4 - 6,
                  height: 38,
                  backgroundColor: selectedMinute === m ? THEME.primary : THEME.bg,
                  borderWidth: 1,
                  borderColor: selectedMinute === m ? THEME.primary : THEME.border,
                  borderRadius: 8,
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
                onPress={() => setSelectedMinute(m)}
              >
                <Text style={{ color: selectedMinute === m ? '#fff' : THEME.text, fontWeight: '700', fontSize: rf(12) }}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity
              style={{
                flex: 1,
                height: 44,
                backgroundColor: THEME.primary,
                borderRadius: 8,
                justifyContent: 'center',
                alignItems: 'center'
              }}
              onPress={() => {
                onSelect(`${selectedHour}:${selectedMinute}`);
                onClose();
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: rf(14) }}>تأكيد</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={{
                flex: 1,
                height: 44,
                backgroundColor: THEME.surface,
                borderWidth: 1,
                borderColor: THEME.border,
                borderRadius: 8,
                justifyContent: 'center',
                alignItems: 'center'
              }}
              onPress={onClose}
            >
              <Text style={{ color: THEME.text, fontWeight: '800', fontSize: rf(14) }}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const createStyles = (THEME, screenWidth = 390) => {
  const isTablet = screenWidth >= 600;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: THEME.bg },
    scrollContent: { padding: rs(16), paddingBottom: rs(60) },

    headerContainer: { paddingHorizontal: rs(16), paddingVertical: rs(12), borderBottomWidth: 1, borderBottomColor: THEME.border, backgroundColor: THEME.surface },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerTitleContainer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerTitle: { fontSize: isTablet ? rf(20) : rf(18), fontWeight: '900', color: THEME.text },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerSubtitle: { fontSize: rf(12), color: THEME.textMuted, fontWeight: '500', marginTop: rs(4) },
    backBtn: {
      width: rs(36), height: rs(36), borderRadius: rs(8),
      backgroundColor: THEME.surface,
      borderWidth: 1, borderColor: THEME.border,
      justifyContent: 'center', alignItems: 'center',
    },
    stepPill: {
      flexDirection: 'row', alignItems: 'center', gap: rs(6),
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      borderWidth: 1, borderColor: 'rgba(59, 130, 246, 0.2)',
      paddingHorizontal: rs(12), paddingVertical: rs(6),
      borderRadius: rs(20),
      alignSelf: 'flex-start',
    },
    stepPillText: { color: THEME.primary, fontSize: rf(10), fontWeight: '700' },

    block: {
      backgroundColor: THEME.surface,
      borderRadius: rs(12),
      borderWidth: 1,
      borderColor: THEME.border,
      padding: rs(16),
      marginBottom: rs(16),
    },
    gridRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', width: '100%' },
    gridCol: {},

    label: {
      fontSize: isTablet ? rf(12) : rf(10), fontWeight: '800',
      color: THEME.textMuted,
      textTransform: 'uppercase',
      marginBottom: rs(6),
      textAlign: 'left',
    },

    inputContainer: {
      backgroundColor: THEME.bg,
      borderWidth: 1, borderColor: THEME.border,
      borderRadius: rs(8),
      height: isTablet ? rs(52) : rs(46),
      justifyContent: 'center',
      overflow: 'hidden',
    },
    input: {
      flex: 1,
      height: '100%',
      paddingVertical: 0,
      color: THEME.text,
      fontSize: isTablet ? rf(15) : rf(14),
      paddingHorizontal: rs(12),
      textAlign: 'left',
    },
    inputIconLeft: { position: 'absolute', left: rs(12), zIndex: 1 },
    inputIconRight: { position: 'absolute', right: rs(12), zIndex: 1 },

    dateToggle: {
      flexDirection: 'row',
      backgroundColor: THEME.bg,
      borderWidth: 1, borderColor: THEME.border,
      borderRadius: rs(8),
      height: isTablet ? rs(52) : rs(46),
      padding: rs(4),
    },
    dateBtn: {
      flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: rs(6),
    },
    dateBtnActive: { backgroundColor: THEME.border },
    dateText: { color: THEME.textMuted, fontSize: isTablet ? rf(14) : rf(13), fontWeight: '600' },
    dateTextActive: { color: THEME.primary },

    pillsRow: { flexDirection: 'row', gap: rs(8), flexWrap: 'wrap' },
    pillBtn: {
      flexDirection: 'row', alignItems: 'center', gap: rs(6),
      backgroundColor: THEME.bg,
      borderWidth: 1, borderColor: THEME.border,
      paddingHorizontal: rs(12), paddingVertical: rs(6),
      borderRadius: rs(16),
      marginBottom: rs(4),
    },
    pillBtnActive: { borderColor: THEME.primary },
    pillText: { color: THEME.textMuted, fontSize: rf(10), fontWeight: '800' },
    pillTextActive: { color: THEME.primary },
    pillDot: { width: rs(6), height: rs(6), borderRadius: rs(3), backgroundColor: THEME.border },
    pillDotActive: { backgroundColor: THEME.primary },

    checkboxContainer: { flexDirection: 'row', alignItems: 'center', gap: rs(8) },
    checkboxBox: {
      width: rs(18), height: rs(18), borderRadius: rs(4),
      borderWidth: 1, borderColor: THEME.border,
      backgroundColor: THEME.bg,
      justifyContent: 'center', alignItems: 'center',
    },
    checkboxChecked: { backgroundColor: THEME.primary, borderColor: THEME.primary },
    checkboxLabel: { color: THEME.text, fontSize: rf(13), fontWeight: '600' },

    methodBox: {
      backgroundColor: THEME.bg,
      borderWidth: 1, borderColor: THEME.border,
      borderRadius: rs(8),
      padding: rs(12),
      alignItems: 'flex-start',
      width: '100%',
    },

    submitBtn: {
      backgroundColor: THEME.primary,
      paddingHorizontal: rs(24), paddingVertical: rs(14),
      borderRadius: rs(8),
      minWidth: rs(140), alignItems: 'center',
    },
    submitText: { color: '#FFF', fontSize: rf(14), fontWeight: '800', textTransform: 'uppercase' },

    modalOverlay: {
      flex: 1, backgroundColor: 'rgba(0,0,0,0.7)',
      justifyContent: 'center', alignItems: 'center', padding: rs(20),
    },
    modalContent: {
      backgroundColor: THEME.surface,
      width: '100%',
      borderRadius: rs(16),
      borderWidth: 1, borderColor: THEME.border,
      padding: rs(20),
    },
    modalTitle: { color: THEME.text, fontSize: rf(16), fontWeight: '700', marginBottom: rs(16), textAlign: 'center' },
    optionBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start',
      paddingVertical: rs(13), paddingHorizontal: rs(16),
      borderBottomWidth: 1, borderBottomColor: THEME.border,
    },
    optionBtnActive: { backgroundColor: THEME.bg },
    optionText: { color: THEME.text, fontSize: rf(14), marginLeft: rs(12), textAlign: 'left' },
    optionTextActive: { color: THEME.primary, fontWeight: '700' },
    noResults: { color: THEME.textMuted, textAlign: 'center', padding: rs(20), fontSize: rf(14) },
    alertContent: {
      backgroundColor: THEME.surface,
      width: '90%',
      maxWidth: 420,
      borderRadius: rs(24),
      borderWidth: 1,
      borderColor: THEME.border,
      padding: rs(24),
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 8,
    },
    alertIconBg: {
      width: rs(64), height: rs(64), borderRadius: rs(32),
      justifyContent: 'center', alignItems: 'center',
      marginBottom: rs(16),
    },
    alertTitle: {
      color: THEME.text, fontSize: rf(18), fontWeight: '800',
      marginBottom: rs(8), textAlign: 'center',
    },
    alertText: {
      color: THEME.textMuted, fontSize: rf(14), textAlign: 'center',
      marginBottom: rs(24), lineHeight: rf(22),
    },
    alertOkBtn: {
      borderRadius: rs(12), height: rs(50),
      justifyContent: 'center', alignItems: 'center', width: '100%',
    },
    alertOkBtnText: { color: '#FFF', fontSize: rf(14), fontWeight: '700' },
    confirmContent: {
      backgroundColor: THEME.surface,
      width: '90%',
      maxWidth: 420,
      borderRadius: rs(24),
      borderWidth: 1,
      borderColor: THEME.border,
      padding: rs(24),
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 8,
    },
    confirmIconBg: {
      width: rs(64), height: rs(64), borderRadius: rs(32),
      backgroundColor: THEME.primary + '1a',
      justifyContent: 'center', alignItems: 'center',
      marginBottom: rs(16),
    },
    confirmTitle: {
      color: THEME.text, fontSize: rf(18), fontWeight: '800',
      marginBottom: rs(8), textAlign: 'center',
    },
    confirmText: {
      color: THEME.textMuted, fontSize: rf(14), textAlign: 'center',
      marginBottom: rs(24), lineHeight: rf(22),
    },
    confirmActions: { flexDirection: 'row-reverse', gap: rs(12), width: '100%' },
    confirmBtn: {
      flex: 1, height: rs(50), borderRadius: rs(12),
      backgroundColor: THEME.primary,
      justifyContent: 'center', alignItems: 'center',
    },
    confirmBtnText: { color: '#FFF', fontSize: rf(14), fontWeight: '700' },
    cancelBtn: {
      flex: 1, height: rs(50), borderRadius: rs(12),
      backgroundColor: THEME.border,
      justifyContent: 'center', alignItems: 'center',
    },
    cancelBtnText: { color: THEME.textMuted, fontSize: rf(14), fontWeight: '700' },
  });
};

